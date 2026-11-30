from datetime import UTC, datetime
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock

from collector.__main__ import access, evidence_for_unresearched, source_summary
from collector.adapters import aud_api, jsonld_html, rss
from collector.http import Client, FetchError, PRODUCT, Response, robots, robots_rule
from collector.model import merge, status, validate

SOURCE_URL = "https://shop.example.com/sale"
TODAY = "2026-11-30"
SNAPSHOT = datetime(2026, 11, 30, 14, tzinfo=UTC)
SOURCE = {"id": "shop", "kind": "merchant", "url": SOURCE_URL, "reviewedOn": TODAY, "markets": ["GB"],
          "categories": ["gaming"], "channels": [{"type": "web", "url": SOURCE_URL}]}
CONFIG = {"season": 2026, "markets": {"GB": "UK", "US": "US"}, "categories": {"gaming": "Gaming"}}
DEAL = {"id": "example-2026", "source": "shop", "name": "Example game", "url": SOURCE_URL,
        "markets": ["GB"], "category": "gaming", "event": "black-friday", "season": 2026,
        "offer": "10% off", "terms": "One-time purchase", "discountPercent": 10,
        "verifiedOn": TODAY, "endsAt": "2026-11-30T14:00:00Z"}


class NetworkTests(unittest.TestCase):
    def test_robots_delay_applies_to_first_endpoint_request_and_later_retries(self):
        ticks = [0]
        waiting = Mock(side_effect=lambda seconds: ticks.__setitem__(0, ticks[0] + seconds))
        client = Client(Path("."), network=True, now=lambda: ticks[0], wait=waiting)
        client._pace(SOURCE_URL, 0)
        client._pace(SOURCE_URL, 6)
        client._pace(SOURCE_URL, 3)
        self.assertEqual([call.args[0] for call in waiting.call_args_list], [6, 6])

    def test_retry_after_is_respected_and_not_bypassed(self):
        with TemporaryDirectory() as cache:
            waiting = Mock()
            client = Client(Path(cache), network=True, wait=waiting, min_interval=0, retries=2)
            client._request = Mock(return_value=Response(429, {"retry-after": "120"}, b"", SNAPSHOT.isoformat()))
            self.assertEqual(client.fetch(SOURCE_URL).status, 429)
            self.assertEqual(client._request.call_count, 1)
            waiting.assert_not_called()

    def test_conditional_cache_and_offline_network_gate(self):
        with TemporaryDirectory() as cache:
            clock = [SNAPSHOT.timestamp()]
            client = Client(Path(cache), network=True, now=lambda: clock[0], min_interval=0)
            client._request = Mock(side_effect=[
                Response(200, {"etag": "example"}, b"unchanged", SNAPSHOT.isoformat()),
                Response(304, {}, b"", "2026-11-30T14:00:11+00:00"),
            ])
            self.assertEqual(client.fetch(SOURCE_URL, ttl=10).body, b"unchanged")
            client.network = False
            self.assertTrue(client.fetch(SOURCE_URL, ttl=10).cache_hit)
            clock[0] += 11
            with self.assertRaises(FetchError):
                client.fetch(SOURCE_URL, ttl=10)
            client.network = True
            self.assertEqual(client.fetch(SOURCE_URL, ttl=10).body, b"unchanged")
            self.assertEqual(client._request.call_args.args[1]["If-None-Match"], "example")

    def test_redirect_or_missing_policy_fails_closed_off_origin(self):
        client = Mock()
        client.fetch.return_value = Response(302, {"location": "https://other.example.com/robots.txt"}, b"", SNAPSHOT.isoformat())
        self.assertFalse(robots(client, SOURCE_URL)["allowed"])
        self.assertEqual(client.fetch.call_count, 1)
        client.fetch.return_value = Response(403, {}, b"", SNAPSHOT.isoformat())
        self.assertEqual(robots(client, SOURCE_URL)["status"], "unavailable")

    def test_robots_wildcards_specific_groups_and_longest_rule(self):
        policy = f"User-agent: *\nDisallow: /\n\nUser-agent: {PRODUCT}\nDisallow: /api/*\nAllow: /api/allowed$\nCrawl-delay: 4"
        self.assertEqual(robots_rule(policy, "https://shop.example.com/api/allowed"), (True, 4))
        self.assertEqual(robots_rule(policy, "https://shop.example.com/api/allowed?x=1"), (False, 4))
        self.assertFalse(robots_rule("User-agent: *\nDisallow: /api/*", "https://shop.example.com/%61pi/deals")[0])

    def test_adapter_policy_gates_network_before_request(self):
        client = Mock()
        approval = {"adapter": "jsonld-offers", "endpoint": SOURCE_URL}
        self.assertEqual(access(SOURCE, approval, client)[1]["status"], "policy-hold")
        client.fetch.assert_not_called()


class AdapterTests(unittest.TestCase):
    def test_rss_api_collect_links_without_republishing_content(self):
        feed = "<rss><channel><item><title>Sample</title><link>/sale</link></item></channel></rss>"
        self.assertEqual(rss(feed, SOURCE, SOURCE_URL, TODAY).links[0]["url"], SOURCE_URL)
        with self.assertRaises(ValueError):
            rss("<!DOCTYPE external SYSTEM 'https://example.com/'>", SOURCE, SOURCE_URL, TODAY)
        payload = json.dumps({"deals": [{"url": "/sale", "title": "Do not import"}, {"url": "https://other.example.com/"}]})
        result = aud_api(payload, SOURCE, SOURCE_URL, TODAY)
        self.assertEqual(len(result.links), 1)
        self.assertFalse(result.deals)
        self.assertNotIn("title", result.links[0])

    def test_html_requires_comparison_price_and_published_deadline(self):
        def parse(offer):
            product = {"@type": "Product", "name": "Example game", "offers": offer}
            return jsonld_html(f'<script type="application/ld+json">{json.dumps(product)}</script>', SOURCE, SOURCE_URL, TODAY)
        offer = {"@type": "Offer", "availability": "https://schema.org/InStock", "price": "9.00",
                 "priceCurrency": "GBP", "priceValidUntil": "2026-12-01"}
        self.assertFalse(parse(offer).deals)
        offer["priceSpecification"] = {"priceType": "ListPrice", "price": 10, "priceCurrency": "GBP"}
        self.assertEqual(parse(offer).deals[0]["price"]["amountMinor"], 900)
        offer["priceValidUntil"] = "2026-11-29"
        self.assertFalse(parse(offer).deals)


class CatalogTests(unittest.TestCase):
    def test_exact_expiration_and_unknown_dates(self):
        self.assertEqual(status(DEAL, SNAPSHOT), "expired")
        self.assertEqual(status({**DEAL, "endsAt": "2026-11-30T14:00:01Z"}, SNAPSHOT), "active-window")
        copy = {key: value for key, value in DEAL.items() if key != "endsAt"}
        self.assertEqual(status(copy, SNAPSHOT), "end-unconfirmed")

    def test_duplicate_urls_preserve_regional_or_product_variations(self):
        duplicate = {**DEAL, "id": "duplicate", "url": SOURCE_URL + "?utm_campaign=test"}
        other = {**DEAL, "id": "other", "name": "Other game"}
        out, added, errors = merge([DEAL], [duplicate, other], {"shop": SOURCE}, CONFIG, SNAPSHOT)
        self.assertEqual(added, ["other"])
        self.assertEqual(len(out), 2)
        self.assertFalse(errors)

    def test_wrong_host_and_market_fail_validation(self):
        for values in [{"url": "https://other.example.com/"}, {"markets": ["US"]}, {"discountPercent": 101}]:
            with self.subTest(values):
                with self.assertRaises(ValueError):
                    validate({**DEAL, **values}, {"shop": SOURCE}, CONFIG, SNAPSHOT)

    def test_confirmed_counts_exclude_unresearched_rows(self):
        pending = {**SOURCE, "collection": evidence_for_unresearched(SOURCE)}
        summary = source_summary([pending])
        self.assertEqual(summary["remaining"], 1)
        self.assertEqual(summary["confirmed"], 0)


if __name__ == "__main__":
    unittest.main()
