"""Run the collector from the repository root."""
from __future__ import annotations

import argparse
from collections import Counter
from datetime import UTC, datetime
import json
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlsplit
from xml.etree.ElementTree import ParseError

from .adapters import ADAPTERS, Result
from .http import Client, FetchError, atomic_json, origin, robots
from .model import merge, status, utc, validate
from .survey import run as survey

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
CACHE = ROOT / ".collector-cache" / "http"
REPORT = DATA / "collection"


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def save_if_changed(path: Path, data: object) -> None:
    if path.exists() and load(path) == data:
        return
    atomic_json(path, data)


def access(source: dict, approval: dict, client: Client) -> tuple[Result, dict]:
    endpoint = approval["endpoint"]
    method, accept, parse = ADAPTERS[approval["adapter"]]
    policy = source.get("collection", {})
    permission = policy.get("reuse", {})
    channels = {"api": "api", "rss": "feed", "html": "web"}
    if (policy.get("method") != method or not permission.get("evidenceUrl")
            or permission.get("status") not in {"approved-discovery", "approved-publication"}
            or not any(channel["type"] == channels[method] and channel["url"] == endpoint
                       for channel in source["channels"])):
        return Result(), {"status": "policy-hold", "detail": "Endpoint or reuse approval is missing"}
    if method == "html" and origin(source["url"]) != origin(endpoint):
        return Result(), {"status": "policy-hold", "detail": "HTML endpoint is outside the registered origin"}
    observed = robots(client, endpoint)
    if not observed["allowed"]:
        return Result(), {"status": "blocked" if observed["status"] == "accessible" else "unavailable", "robots": observed}
    health = {"robots": observed}
    try:
        response = client.fetch(endpoint, ttl=1800, interval=observed["delaySeconds"], accept=accept)
        health.update(httpStatus=response.status, checkedAt=response.checked_at, cacheHit=response.cache_hit)
        if response.status != 200:
            return Result(), {**health, "status": "unavailable"}
        result = parse(response.text(), source, endpoint, response.checked_at[:10])
        if permission["status"] != "approved-publication" and result.deals:
            return Result(links=result.links), {**health, "status": "policy-hold", "detail": "Publication rights unconfirmed"}
        if response.cache_hit and result.deals:
            # Cached bodies can support diagnostics and links, but do not reverify sale claims.
            result.deals = []
        return result, {**health, "status": "ok", "leads": len(result.links), "deals": len(result.deals)}
    except (FetchError, ValueError, TypeError, ParseError, RecursionError) as error:
        return Result(), {**health, "status": "invalid-response", "detail": str(error)[:160]}


def source_summary(sources: list[dict]) -> dict:
    researched = [source for source in sources if source.get("collection", {}).get("verifiedOn")]
    status_counts = Counter(source["collection"]["status"] for source in researched)
    hosts = {urlsplit(source["collection"]["evidenceUrl"]).hostname.removeprefix("www.") for source in researched}
    terms = Counter(source["collection"]["terms"]["status"] for source in researched)
    return {
        "registryEntries": len(sources), "researchedEntries": len(researched), "distinctEvidenceHosts": len(hosts),
        "confirmed": status_counts["confirmed"], "reachableUnconfirmed": status_counts["reachable-lead"],
        "unavailable": status_counts["unavailable"], "robotsBlocked": status_counts["blocked"],
        "termsLinksLocated": len(researched) - terms["not-located"], "termsUnlocated": terms["not-located"],
        "remaining": len(sources) - len(researched),
    }


def evidence_for_unresearched(source: dict) -> dict:
    return {
        "method": "manual" if source["kind"] in {"merchant", "indie"} else "link-only",
        "status": "not-researched", "verifiedOn": None, "evidenceUrl": source["url"],
        "httpStatus": None, "robots": {"url": origin(source["url"]) + "/robots.txt", "status": "not-checked"},
        "terms": {"url": None, "status": "not-located"},
        "reuse": {"status": "unconfirmed", "evidenceUrl": None, "note": "Automated reuse has not been assessed."},
    }


def archive_snapshot(deals: list[dict], as_of: datetime, *, preserve: bool = False) -> None:
    for season in sorted({deal["season"] for deal in deals}):
        path = DATA / "archives" / str(season) / f"{as_of.date()}.json"
        if preserve and path.exists():
            continue
        season_deals = [deal for deal in deals if deal["season"] == season]
        save_if_changed(path, {"asOf": as_of.isoformat().replace("+00:00", "Z"),
                              "deals": [{**deal, "availability": status(deal, as_of)} for deal in season_deals]})


def render_report(report: dict) -> str:
    sources = report["sources"]
    deals = report["deals"]
    return "\n".join([
        "# Source validation report", "",
        f"Snapshot at {report['asOf']} UTC.", "",
        "| Measurement | Count |", "| --- | ---: |",
        f"| Registry entries | {sources['registryEntries']} |",
        f"| Researched source entries | {sources['researchedEntries']} |",
        f"| Distinct evidence hostnames | {sources['distinctEvidenceHosts']} |",
        f"| Confirmed deal-related sources | {sources['confirmed']} |",
        f"| Reachable sources pending content confirmation | {sources['reachableUnconfirmed']} |",
        f"| Unavailable during the survey | {sources['unavailable']} |",
        f"| Source pages disallowed by robots | {sources['robotsBlocked']} |",
        f"| Published terms or policy links located | {sources['termsLinksLocated']} |",
        f"| Terms links unlocated | {sources['termsUnlocated']} |",
        f"| Registry entries pending research | {sources['remaining']} |",
        f"| Deal records retained | {deals['total']} |",
        f"| Newly collected eligible offers within published windows | {deals['newActive']} |",
        f"| All deals within published windows | {deals['active-window']} |",
        f"| Deals with unconfirmed expiry | {deals['end-unconfirmed']} |",
        f"| Expired deals retained | {deals['expired']} |",
        f"| API or feed discovery links | {report['discoveryLinks']} |",
        "", "A confirmation records deal-related evidence, such as an official promotion page, a reviewed source page, or documented deal API. Reachability alone does not grant reuse.",
        "Unavailable means the requested page or its robots policy could not be verified from this environment. It includes access barriers, redirects outside the verified host, timeouts and HTTP failures.",
        "Offers are checked against merchant-published windows and terms. Actual stock and checkout eligibility can change.",
        "", "See [the source registry](../sources.json), [dated run details](validation.json), [adapter health](health.json), and [collection methodology](../../docs/collection.md).", "",
    ])


def refresh(*, client: Client, as_of: datetime, publish: bool) -> int:
    config = load(DATA / "catalog.json")
    sources = load(DATA / "sources.json")
    indexed = {source["id"]: source for source in sources}
    existing = load(DATA / "deals.json")
    for deal in existing:
        validate(deal, indexed, config, as_of)
    for source in sources:
        if "collection" not in source:
            source["collection"] = evidence_for_unresearched(source)

    incoming, links, health = [], [], []
    editorial = sorted((ROOT / "collector" / "editorial").glob("*.json"))
    for path in editorial:
        if path.stem > as_of.date().isoformat():
            continue
        rows = load(path)
        incoming.extend(rows)
    approvals = load(ROOT / "collector" / "adapters.json")
    old_health = {item["source"]: item for item in load(REPORT / "health.json")} if (REPORT / "health.json").exists() else {}
    old_links = load(REPORT / "discovery-links.json") if (REPORT / "discovery-links.json").exists() else []
    for approval in approvals:
        ident = approval["source"]
        if client.network:
            result, observed = access(indexed[ident], approval, client)
            incoming.extend(result.deals)
            links.extend(result.links if observed["status"] == "ok" else [row for row in old_links if row["source"] == ident])
            health.append({"source": ident, "adapter": approval["adapter"], "endpoint": approval["endpoint"], **observed})
        else:
            health.append(old_health.get(ident, {"source": ident, "status": "not-run-offline"}))
    if not client.network:
        links = old_links

    deals, added, rejected = merge(existing, incoming, indexed, config, as_of)
    if rejected:
        for message in rejected:
            print(message, file=sys.stderr)
        return 1
    previous = {item["id"]: item for item in incoming if item.get("addedOn") == as_of.date().isoformat()}
    totals = Counter(status(deal, as_of) for deal in deals)
    summary = {"asOf": as_of.isoformat().replace("+00:00", "Z"), "sources": source_summary(sources),
               "deals": {"total": len(deals), "newActive": sum(row["id"] in previous and status(row, as_of) == "active-window" for row in deals),
                         **{state: totals[state] for state in ("active-window", "expired", "upcoming", "end-unconfirmed")}},
               "discoveryLinks": len(links)}
    if not publish:
        print(json.dumps({**summary, "newIds": added}, indent=2))
        return 0

    previous_snapshot = utc(config["snapshot"])
    if previous_snapshot.date() != as_of.date():
        archive_snapshot(existing, previous_snapshot, preserve=True)
    config["snapshot"] = summary["asOf"]
    save_if_changed(DATA / "catalog.json", config)
    save_if_changed(DATA / "sources.json", sources)
    save_if_changed(DATA / "deals.json", deals)
    for category in sorted(config["categories"]):
        matching = [deal for deal in deals if deal["category"] == category
                    or category == "lifetime-deals" and deal.get("pricingType") == "lifetime"
                    or category == "free" and (deal.get("pricingType") == "free" or deal.get("price", {}).get("amountMinor") == 0)]
        save_if_changed(DATA / "categories" / f"{category}.json", matching)
    archive_snapshot(deals, as_of)
    save_if_changed(REPORT / "health.json", health)
    save_if_changed(REPORT / "discovery-links.json", links)
    save_if_changed(REPORT / "validation.json", summary)
    (REPORT / "README.md").write_text(render_report(summary), encoding="utf-8", newline="\n")
    subprocess.run(["node", "scripts/catalog.mjs", "build"], cwd=ROOT, check=True)
    print(json.dumps(summary, indent=2))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=("refresh", "research"))
    parser.add_argument("--network", action="store_true", help="Allow outbound requests using the environment's normal network settings")
    parser.add_argument("--publish", action="store_true", help="Write catalog artifacts for review")
    parser.add_argument("--as-of", help="UTC timestamp for the refresh")
    parser.add_argument("--count", type=int, default=190, help="Candidate survey limit")
    parser.add_argument("--workers", type=int, default=8)
    args = parser.parse_args()
    client = Client(CACHE, network=args.network)
    if args.mode == "research":
        if not args.network or not 1 <= args.count <= 250 or not 1 <= args.workers <= 12:
            parser.error("Research requires --network, a count of 1–250, and 1–12 workers")
        survey(ROOT, client, args.count, args.workers)
        return 0
    now = datetime.now(UTC).replace(microsecond=0)
    if args.as_of and args.network:
        parser.error("Use offline mode to reproduce a dated snapshot")
    try:
        as_of = utc(args.as_of) if args.as_of else now
    except ValueError as error:
        parser.error(str(error))
    if as_of > now or as_of < utc(load(DATA / "catalog.json")["snapshot"]):
        parser.error("The refresh timestamp must be between the current catalog snapshot and now")
    return refresh(client=client, as_of=as_of, publish=args.publish)


if __name__ == "__main__":
    raise SystemExit(main())
