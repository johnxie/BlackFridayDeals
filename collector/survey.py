"""Research candidate reachability and policy links without importing offers."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit, urlunsplit

from .http import Client, FetchError, atomic_json, origin, robots

TERMS_HREF = re.compile(r"terms|tos(?:/|$)|legal[-_/]?notice|условия|condiciones|conditions|bedingungen|termos|tandc|user-agreement|termsAndConditions|cgu(?:/|$)", re.I)
TERMS_LABEL = re.compile(r"terms of (?:use|service)|terms (?:and|&) conditions|user agreement|nutzungsbedingungen|conditions d.utilisation|condiciones de uso|termos de uso|condições de uso|terms of sale|^terms$|^agb$|^cgu$", re.I)
DEAL_SIGNAL = re.compile(r"black friday|cyber monday|coupon codes?|daily deals?|special offers?|sale ends|today.s deals|up to\s+\d+\s*%\s*off|rabattcode|gutscheincode|sonderangebote|codes? promo|ofertas? del d[ií]a|cupons? de desconto|descuentos? de|promocional|% off|\b(?:discounts|coupons|clearance)\b", re.I)

PRIORITIES = """appsumo slickdeals dealnews stacksocial saas-friday-deals black-friday-deals-for-developers product-hunt indie-hackers desidime hotukdeals ozbargain redflagdeals mydealz dealabs lowendbox lowendtalk steam humble-bundle gamerpower cheapshark isthereanydeal freetogame jetbrains gitkraken porkbun namecheap best-buy best-buy-canada amazon-singapore flipkart promobit pelando chollometro hardwarezone noon expedia-uae awesome-bfcm tushar-deals thoughtcook-deals mrs-black-friday labex-deals""".split()
SUPPLEMENT = """cursor perplexity jasper writesonic elevenlabs runway descript git-tower tableplus sublime-text postman dash devutils tally transistor obsidian readdle devonthink software-productivity cloudways kinsta siteground hetzner digitalocean vultr ovhcloud scaleway dynadot namesilo ssl-com elementor divi gravity-forms wp-rocket yoast wordfence supabase neon upstash nordvpn proton 1password bitwarden surfshark malwarebytes bitdefender adobe canva sketch envato creative-market mangools semrush se-ranking ahrefs bubble carrd air-table dekudeals deku-deals gog gamesplanet green-man-gaming fanatical itch-io educative udemy coursera edx datacamp packt manning no-starch-press frontend-masters code-with-mosh arturia waves plugin-boutique capture-one dxo on1 mpb framework dell lenovo hp samsung lg newegg micro-center razer logitech corsair monoprice pricerunner cineworld steam epic-games-store safewise rapidapi apilayer app-raven appraven macupdate apps-deals plugin-boutique book-bub dealify dealmirror bundlehunt nike adidas uniqlo sephora decathlon zalando agoda klook skyscanner etihad flight-centre booking-com amtrak singapore-airlines emirates qatar-airways airasia ao argos currys john-lewis pccomponentes fnac darty cdiscount boulanger ldlc pricena cobone sharaf-dg challenger lazada-singapore shopee-singapore fairprice jb-hi-fi officeworks the-good-guys kogan couponzguru couponcabin retailmenot brads-deals woot couponfollow savings blackfriday techbargains smartcanucks canadian-tire canada-computers walmart target costco asos carrefour-spain geizhals idealo-germany mediamarkt-germany otto cheapies coolblue tweakers-pricewatch dealabs promodescuentos dealy-sg cheaperlah shopback-singapore cuponomia buscapé buscape cyberpuerta falabella""".split()

# These links were located on primary publisher or platform documentation.
POLICY = {
    "gamerpower": ("https://www.gamerpower.com/terms-of-use", "https://www.gamerpower.com/api-read", "Documented attribution terms. The published robots file disallows /api/.", "restricted"),
    "freetogame": ("https://www.freetogame.com/terms-of-use", "https://www.freetogame.com/api-doc", "Documented attribution terms. The published robots file disallows /api/.", "restricted"),
    "cheapshark": ("https://apidocs.cheapshark.com/", "https://apidocs.cheapshark.com/", "API requires provider links, discourages bulk catalog polling, and is disallowed by the published robots file.", "restricted"),
    "isthereanydeal": ("https://docs.isthereanydeal.com/", "https://isthereanydeal.com/feeds/", "API terms exclude use that competes with IsThereAnyDeal. RSS reuse for this catalog is unconfirmed.", "restricted"),
    "ozbargain": ("https://www.ozbargain.com.au/wiki/terms_of_use", "https://www.ozbargain.com.au/wiki/help:api", "A published feed or API example alone does not grant redistribution.", "unconfirmed"),
    "ebay-deals": ("https://developer.ebay.com/join/api-license-agreement", "https://developer.ebay.com/api-docs/buy/deal/overview.html", "Production Deals API access and display rights require approval.", "unconfirmed"),
    "keepa": ("https://keepa.com/#!terms", "https://keepa.com/api-docs/deals.html", "Use requires the relevant API subscription and agreement.", "unconfirmed"),
    "steam": ("https://store.steampowered.com/subscriber_agreement/", "https://partner.steamgames.com/doc/webapi", "Public storefront links are retained. No approved storefront deals API or HTML import.", "unconfirmed"),
    "product-hunt": ("https://www.producthunt.com/terms", "https://api.producthunt.com/v2/docs", "Product Hunt API access is distinct from permission to redistribute deals.", "unconfirmed"),
    "appsumo": ("https://appsumo.com/terms/", None, "Use the official sale page for editorial evidence.", "unconfirmed"),
    "desidime": ("https://www.desidime.com/terms", None, "Link to this community and verify any offer with the merchant.", "unconfirmed"),
}
GITHUB_TERMS = "https://docs.github.com/en/site-policy/github-terms/github-terms-of-service"
POLICY_LINKS = {
    "slickdeals": "https://corp-site.slickdeals.net/content-list-slickdeals-terms-of-service/",
    "stacksocial": "https://www.stacksocial.com/terms",
    "lowendbox": "https://lowendbox.com/privacy-policy/",
    "indie-hackers": "https://www.indiehackers.com/terms",
    "best-buy": "https://www.bestbuy.com/site/help-topics/terms-and-conditions/pcmcat204400050067.c?id=pcmcat204400050067",
    "best-buy-canada": "https://www.bestbuy.ca/en-ca/help/policies-and-terms-and-conditions/terms-and-conditions",
    "namecheap": "https://www.namecheap.com/legal/domains/registration-agreement/",
    "porkbun": "https://porkbun.com/legal",
}
EVIDENCE = {
    "gamerpower": "https://www.gamerpower.com/api-read", "freetogame": "https://www.freetogame.com/api-doc",
    "cheapshark": "https://apidocs.cheapshark.com/", "steam": "https://store.steampowered.com/specials",
    "lowendbox": "https://lowendbox.com/blog/dont-miss-the-black-friday-deals/",
    "black-friday-deals-for-developers": "https://blackfridaydeals.dev/blog/black-friday-saas-deals",
}


class PolicyLinks(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.current = None
        self.links = []

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.current = (dict(attrs).get("href", ""), [])

    def handle_data(self, text):
        if self.current:
            self.current[1].append(text)

    def handle_endtag(self, tag):
        if tag == "a" and self.current:
            self.links.append((self.current[0], " ".join(self.current[1]).strip()))
            self.current = None


def terms_link(page: str, html: str) -> str | None:
    parser = PolicyLinks()
    parser.feed(html)
    matches = []
    for href, label in parser.links:
        if not href or href.startswith("#") or href.startswith("//"):
            continue
        target = urljoin(page, href)
        try:
            origin(target)
        except ValueError:
            continue
        parts = urlsplit(target)
        if TERMS_LABEL.search(label) or TERMS_HREF.search(parts.path):
            score = (4 if TERMS_LABEL.search(label) else 0) + (2 if origin(target) == origin(page) else 0)
            matches.append((score, urlunsplit((parts.scheme, parts.netloc, parts.path, "", ""))))
    return max(matches, default=(0, None))[1]


def select(sources: list[dict], seed: list[dict], count: int) -> list[dict]:
    by_id = {source["id"]: source for source in sources}
    ordered = (PRIORITIES + [source["id"] for source in sources if source["reviewedOn"]]
               + [row["id"] for row in seed if row.get("id") and row.get("num", 0) < 126] + SUPPLEMENT)
    found, used, hosts, publishers = [], set(), set(), set()
    for ident in ordered:
        source = by_id.get(ident)
        if not source or ident in used or source["kind"] == "reddit":
            continue
        host = urlsplit(EVIDENCE.get(ident, source["url"])).hostname.removeprefix("www.")
        if ident not in PRIORITIES and (host in hosts or source["publisher"] in publishers):
            continue
        found.append(source)
        used.add(ident)
        hosts.add(host)
        publishers.add(source["publisher"])
        if len(found) == count:
            break
    return found


def check_source(source: dict, client: Client) -> tuple[str, dict]:
    ident = source["id"]
    page = EVIDENCE.get(ident, source["url"])
    rules = robots(client, page)
    status, body, effective = "unavailable", "", page
    page_http = None
    if rules["allowed"]:
        try:
            res = client.fetch(page, ttl=86400, interval=rules["delaySeconds"], accept="text/html")
            if res.status in {301, 302, 307, 308} and (location := res.headers.get("location")):
                target = urljoin(page, location)
                if urlsplit(page).hostname.removeprefix("www.") == urlsplit(target).hostname.removeprefix("www."):
                    redirected_rules = robots(client, target)
                    if redirected_rules["allowed"]:
                        effective = target
                        rules = redirected_rules
                        res = client.fetch(target, ttl=86400, interval=rules["delaySeconds"], accept="text/html")
            page_http = res.status
            if page_http == 200:
                body = res.text()
                status = "confirmed" if source["reviewedOn"] or ident in EVIDENCE or DEAL_SIGNAL.search(body) else "reachable-lead"
        except (FetchError, ValueError, AttributeError):
            pass
    elif rules["status"] == "accessible":
        status = "blocked"
    term, program, note, reuse = POLICY.get(ident, (None, None, "Explicit automated reuse permission was not established.", "unconfirmed"))
    discovered = POLICY_LINKS.get(ident) or (terms_link(effective, body) if body else None)
    if source["kind"] == "github":
        term = GITHUB_TERMS
    return ident, {
        "method": "manual" if source["kind"] in {"merchant", "indie"} else "link-only",
        "status": status, "verifiedOn": datetime.now(UTC).date().isoformat(),
        "evidenceUrl": effective, "httpStatus": page_http, "robots": rules,
        "terms": {"url": term or discovered, "status": "reviewed" if term and ident in POLICY else
                  "located-unreviewed" if term or discovered else "not-located"},
        "reuse": {"status": reuse, "evidenceUrl": program or term, "note": note},
    }


def run(root: Path, client: Client, count: int, workers: int) -> None:
    sources_path = root / "data" / "sources.json"
    sources = json.loads(sources_path.read_text(encoding="utf-8"))
    seed = json.loads((root / "data" / "seed-crosswalk.json").read_text(encoding="utf-8"))
    selected = select(sources, seed, count)
    print(f"Researching {len(selected)} candidates", flush=True)
    with ThreadPoolExecutor(max_workers=workers) as pool:
        inspected = dict(pool.map(lambda source: check_source(source, client), selected))
    for source in sources:
        if source["id"] in inspected:
            observed = inspected[source["id"]]
            if source.get("collection", {}).get("reuse", {}).get("status", "").startswith("approved-"):
                observed["reuse"] = source["collection"]["reuse"]
                observed["method"] = source["collection"]["method"]
            source["collection"] = observed
    atomic_json(sources_path, sources)
    print(f"Recorded {len(inspected)} source research results", flush=True)
