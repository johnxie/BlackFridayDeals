"""Adapters return facts or links. The caller owns policy, health, and publishing."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal, InvalidOperation
import hashlib
from html.parser import HTMLParser
import json
import re
from urllib.parse import urljoin
from xml.etree import ElementTree

from .http import origin


@dataclass
class Result:
    deals: list[dict] = field(default_factory=list)
    links: list[dict] = field(default_factory=list)


def links_only(values, source: dict, endpoint: str) -> Result:
    seen = set()
    result = Result()
    allowed_origins = {origin(source["url"]), origin(endpoint)}
    for value in values:
        if not isinstance(value, str):
            continue
        target = urljoin(endpoint, value)
        try:
            if origin(target) not in allowed_origins or target in seen:
                continue
        except ValueError:
            continue
        seen.add(target)
        result.links.append({"source": source["id"], "url": target, "discoveredVia": endpoint})
    return result


def aud_api(body: str, source: dict, endpoint: str, _: str) -> Result:
    payload = json.loads(body)
    rows = payload.get("deals", payload.get("items", payload.get("results"))) if isinstance(payload, dict) else payload
    if not isinstance(rows, list):
        raise ValueError("Deals API response does not contain an array")
    if any(not isinstance(row, dict) for row in rows):
        raise ValueError("Invalid deals API row")
    return links_only((row.get("url") or row.get("permalink") or row.get("deal_url") for row in rows), source, endpoint)


def rss(body: str, source: dict, endpoint: str, _: str) -> Result:
    if re.search(r"<!\s*(DOCTYPE|ENTITY)\b", body, re.I):
        raise ValueError("XML declarations with entities are unsupported")
    root = ElementTree.fromstring(body)
    if root.tag.split("}")[-1] not in {"rss", "RDF", "feed"}:
        raise ValueError("Expected RSS or Atom")
    values = []
    for item in root.iter():
        if item.tag.split("}")[-1] not in {"entry", "item"}:
            continue
        for element in item:
            if element.tag.split("}")[-1] == "link" and element.attrib.get("rel", "alternate") == "alternate":
                values.append(element.attrib.get("href", element.text))
    return links_only(values, source, endpoint)


class StructuredData(HTMLParser):
    def __init__(self):
        super().__init__()
        self.active = False
        self.buffer = []
        self.scripts = []

    def handle_starttag(self, tag, attrs):
        if tag == "script" and dict(attrs).get("type") == "application/ld+json":
            self.active = True
            self.buffer = []

    def handle_data(self, text):
        if self.active:
            self.buffer.append(text)

    def handle_endtag(self, tag):
        if tag == "script" and self.active:
            self.scripts.append("".join(self.buffer))
            self.active = False


def nodes(value, depth=0):
    if depth >= 25:
        return
    if isinstance(value, list):
        for item in value:
            yield from nodes(item, depth + 1)
    elif isinstance(value, dict):
        yield value
        if "@graph" in value:
            yield from nodes(value["@graph"], depth + 1)


def iso_day(value: str) -> str:
    day = date.fromisoformat(value)
    if day.isoformat() != value:
        raise ValueError("Expected an ISO calendar date")
    return value


def jsonld_html(body: str, source: dict, endpoint: str, checked_on: str) -> Result:
    parser = StructuredData()
    parser.feed(body)
    result = Result()
    for script in parser.scripts:
        try:
            objects = list(nodes(json.loads(script)))
        except (ValueError, RecursionError):
            continue
        for product in objects:
            if product.get("@type") != "Product" or not isinstance(product.get("name"), str):
                continue
            for offer in nodes(product.get("offers")):
                if offer.get("@type") != "Offer" or offer.get("availability") != "https://schema.org/InStock":
                    continue
                currency = offer.get("priceCurrency")
                if currency not in {"USD", "CAD", "GBP", "EUR", "AUD", "NZD", "SGD", "INR", "AED"}:
                    continue
                specs = offer.get("priceSpecification")
                reference = next((group.get("price") for group in nodes(specs)
                                  if group.get("priceType") in {"https://schema.org/ListPrice", "ListPrice"}
                                  and group.get("priceCurrency") == currency), None)
                try:
                    amount, original = Decimal(str(offer["price"])), Decimal(str(reference))
                    end = iso_day(offer["priceValidUntil"])
                    if not (amount.is_finite() and original.is_finite() and 0 <= amount < original <= 1000000):
                        continue
                    if any(value * 100 != int(value * 100) for value in (amount, original)):
                        continue
                except (KeyError, TypeError, ValueError, InvalidOperation):
                    continue
                if end < checked_on:
                    continue
                product_url = urljoin(endpoint, offer.get("url") or product.get("url") or endpoint)
                if origin(product_url) != origin(endpoint):
                    continue
                name = " ".join(product["name"].split())
                if not name or len(name) > 160:
                    continue
                ident = hashlib.sha256(f"{product_url}\n{name}\n{currency}".encode()).hexdigest()[:12]
                result.deals.append({
                    "id": f"{source['id']}-{ident}-{checked_on[:4]}",
                    "name": name, "source": source["id"], "category": source["categories"][0],
                    "markets": source["markets"], "season": int(checked_on[:4]), "event": "seasonal",
                    "url": product_url, "offer": "Merchant-published sale price",
                    "terms": "The publisher lists the item as in stock. Check local eligibility and shipping.",
                    "endsOn": end, "verifiedOn": checked_on, "addedOn": checked_on,
                    "price": {"amountMinor": int(amount * 100), "originalMinor": int(original * 100),
                              "currency": currency, "period": "once"},
                    "provenance": {"method": "html", "evidenceUrl": endpoint},
                })
    return result


ADAPTERS = {"aud-api": ("api", "application/json", aud_api),
            "rss-links": ("rss", "application/rss+xml, application/atom+xml, application/xml", rss),
            "jsonld-offers": ("html", "text/html", jsonld_html)}
