"""Catalog records, duplicate checks, and dated availability."""
from __future__ import annotations

from collections.abc import Iterable
from datetime import date, datetime
from itertools import chain, repeat
import math
import re
import unicodedata
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from .http import origin

SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
TRACKING = {"fbclid", "gclid", "msclkid"}
EVENTS = {"black-friday", "cyber-monday", "seasonal", "evergreen"}


def utc(value: str) -> datetime:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z", value):
        raise ValueError("Use a UTC timestamp like 2026-11-30T12:00:00Z")
    return datetime.fromisoformat(value)


def day(value: str) -> date:
    result = date.fromisoformat(value)
    if result.isoformat() != value:
        raise ValueError("Use an ISO calendar date")
    return result


def status(deal: dict, as_of: datetime) -> str:
    today = as_of.date()
    if ("endsAt" in deal and as_of >= utc(deal["endsAt"])) or ("endsOn" in deal and today > day(deal["endsOn"])):
        return "expired"
    if ("startsAt" in deal and as_of < utc(deal["startsAt"])) or ("startsOn" in deal and today < day(deal["startsOn"])):
        return "upcoming"
    return "active-window" if "endsAt" in deal or "endsOn" in deal else "end-unconfirmed"


def canonical_link(url: str) -> str:
    parts = urlsplit(url)
    params = sorted((key, value) for key, value in parse_qsl(parts.query, keep_blank_values=True)
                    if key.lower() not in TRACKING and not key.lower().startswith("utm_"))
    return urlunsplit((parts.scheme, parts.netloc.lower(), parts.path.rstrip("/") or "/", urlencode(params), ""))


def normalized_name(name: str) -> str:
    return " ".join(re.findall(r"\w+", unicodedata.normalize("NFKC", name).casefold()))


def identity(deal: dict) -> tuple:
    return deal["season"], deal["event"], normalized_name(deal["name"]), tuple(sorted(deal["markets"]))


def validate(deal: dict, sources: dict[str, dict], config: dict, as_of: datetime) -> None:
    if not SLUG.fullmatch(deal["id"]):
        raise ValueError("Invalid deal ID")
    source = sources[deal["source"]]
    if source["kind"] not in {"merchant", "indie"} or not source["reviewedOn"]:
        raise ValueError("A reviewed merchant or developer source is required")
    if origin(deal["url"]) != origin(source["url"]):
        raise ValueError("Evidence URL is outside the registered source origin")
    if deal["category"] not in config["categories"] or deal["category"] not in source["categories"]:
        raise ValueError("Unknown or incompatible category")
    markets = deal["markets"]
    if (not isinstance(markets, list) or not markets or len(set(markets)) != len(markets)
            or not set(markets) <= set(config["markets"])
            or ("GLOBAL" not in source["markets"] and not set(markets) <= set(source["markets"]))):
        raise ValueError("Unknown or incompatible market")
    if deal["event"] not in EVENTS or type(deal["season"]) is not int or not 2000 <= deal["season"] <= config["season"]:
        raise ValueError("Invalid event or season")
    if any(not isinstance(deal[field], str) or not deal[field].strip() for field in ("name", "offer", "terms")):
        raise ValueError("Required text fields are missing")
    if day(deal["verifiedOn"]) > as_of.date():
        raise ValueError("Verification date is in the future")
    for prefix in ("starts", "ends"):
        if prefix + "At" in deal and prefix + "On" in deal:
            raise ValueError("Use either a date or an instant")
        if prefix + "At" in deal:
            utc(deal[prefix + "At"])
        if prefix + "On" in deal:
            day(deal[prefix + "On"])
    first = deal.get("startsAt", deal.get("startsOn", ""))[:10]
    last = deal.get("endsAt", deal.get("endsOn", ""))[:10]
    if first and last and (first > last or (deal.get("startsAt") and deal.get("endsAt") and
                                            utc(deal["startsAt"]) > utc(deal["endsAt"]))):
        raise ValueError("Offer ends before it starts")
    if deal.get("discountKind") not in {None, "up-to"} or ("discountKind" in deal and "discountPercent" not in deal):
        raise ValueError("Invalid discount qualifier")
    if "discountPercent" in deal and (type(deal["discountPercent"]) not in {int, float} or
            not math.isfinite(deal["discountPercent"]) or not 0 <= deal["discountPercent"] <= 100):
        raise ValueError("Invalid discount percentage")
    if "price" in deal:
        price = deal["price"]
        if not re.fullmatch(r"[A-Z]{3}", price["currency"]) or price["period"] not in {"once", "month", "year"}:
            raise ValueError("Invalid currency or billing period")
        keys = ("amountMinor", "originalMinor", "renewalMinor")
        if "amountMinor" not in price or any(type(price[key]) is not int or not 0 <= price[key] <= 2**53-1
                                             for key in keys if key in price):
            raise ValueError("Invalid price amount")
        if price.get("originalMinor", price["amountMinor"]) < price["amountMinor"]:
            raise ValueError("Original price is less than sale price")


def merge(existing: list[dict], incoming: list[dict], sources: dict, config: dict,
          as_of: datetime, *, fresh: Iterable[dict] = ()) -> tuple[list[dict], list[str], list[str]]:
    rows = {deal["id"]: deal for deal in existing}
    added, rejected = [], []
    for deal, live in chain(zip(incoming, repeat(False)), zip(fresh, repeat(True))):
        if not isinstance(deal, dict):
            rejected.append("Expected a deal object")
            continue
        try:
            validate(deal, sources, config, as_of)
        except (KeyError, TypeError, ValueError) as error:
            rejected.append(f"{deal.get('id', '?')}: {error}")
            continue
        previous = rows.get(deal["id"])
        if previous:
            if previous["source"] != deal["source"] or identity(previous) != identity(deal):
                rejected.append(f"{deal['id']}: identifier conflict")
            elif deal["verifiedOn"] > previous["verifiedOn"] or (live and deal["verifiedOn"] == previous["verifiedOn"]):
                updated = {**previous, **deal}
                if "addedOn" in previous:
                    updated["addedOn"] = previous["addedOn"]
                for prefix in ("starts", "ends"):
                    for field, counterpart in (("At", "On"), ("On", "At")):
                        if prefix + field in deal:
                            updated.pop(prefix + counterpart, None)
                try:
                    validate(updated, sources, config, as_of)
                except (KeyError, TypeError, ValueError) as error:
                    rejected.append(f"{deal['id']}: invalid merged offer: {error}")
                else:
                    rows[deal["id"]] = updated
            continue
        duplicate = any(identity(other) == identity(deal) and
                        (other["source"] == deal["source"] or canonical_link(other["url"]) == canonical_link(deal["url"]))
                        for other in rows.values())
        if not duplicate:
            rows[deal["id"]] = deal
            added.append(deal["id"])
    return sorted(rows.values(), key=lambda row: (row["season"], row["id"])), added, rejected
