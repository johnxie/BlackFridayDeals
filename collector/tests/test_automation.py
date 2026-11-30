from datetime import UTC, date, datetime
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch

from collector import __main__ as collector
from collector.adapters import Result
from collector.schedule import DAILY, DECEMBER_PULSE, PULSE, sale_window, should_collect
from test_collection import CONFIG, DEAL, SNAPSHOT, SOURCE


class ScheduleTests(unittest.TestCase):
    def test_cron_and_calendar_stay_in_sync(self):
        workflow = Path(".github/workflows/collect.yml").read_text(encoding="utf-8")
        for expression in (DAILY, PULSE, DECEMBER_PULSE):
            self.assertIn(f"cron: '{expression}'", workflow)
        self.assertEqual(sale_window(2026, 0, 0), (date(2026, 11, 27), date(2026, 11, 30)))
        self.assertEqual(sale_window(2030, 7, 5), (date(2030, 11, 22), date(2030, 12, 7)))
        self.assertTrue(should_collect(date(2030, 12, 2), DECEMBER_PULSE, "weekly", 0, 0))
        self.assertFalse(should_collect(date(2030, 12, 3), DECEMBER_PULSE, "weekly", 0, 0))

    def test_offseason_and_manual_dispatch(self):
        monday, tuesday = date(2026, 10, 5), date(2026, 10, 6)
        self.assertTrue(should_collect(tuesday, DAILY, "daily", 0, 0))
        self.assertTrue(should_collect(monday, DAILY, "weekly", 0, 0))
        self.assertFalse(should_collect(tuesday, DAILY, "weekly", 0, 0))
        self.assertFalse(should_collect(tuesday, PULSE, "daily", 0, 0))
        self.assertTrue(should_collect(tuesday, "manual", "weekly", 0, 0))
        with self.assertRaises(ValueError):
            should_collect(monday, DAILY, "hourly", 0, 0)


class SafeRefreshTests(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(TemporaryDirectory())
        self.root = Path(directory)
        self.data = self.root / "data"
        self.report = self.root / "diagnostics.json"
        self.source = {**SOURCE, "collection": collector.evidence_for_unresearched(SOURCE)}
        self.config = {**CONFIG, "snapshot": "2026-11-30T13:00:00Z"}
        self.approval = {"source": SOURCE["id"], "adapter": "jsonld-offers", "endpoint": SOURCE["url"]}
        for path, body in [("data/catalog.json", self.config), ("data/deals.json", [DEAL]),
                           ("data/sources.json", [self.source]), ("collector/adapters.json", [self.approval])]:
            collector.atomic_json(self.root / path, body)
        self.enterContext(patch.multiple(collector, ROOT=self.root, DATA=self.data, REPORT=self.data / "collection"))
        self.render = self.enterContext(patch.object(collector.subprocess, "run"))

    def collect(self, result, as_of=SNAPSHOT, health="ok"):
        with patch.object(collector, "access", return_value=(result, {"status": health})):
            return collector.refresh(client=Mock(network=True), as_of=as_of, publish=True,
                                     automation_report=self.report)

    def catalog_files(self):
        return {file: file.read_bytes() for file in self.data.rglob("*") if file.is_file()}

    def diagnostics(self):
        return json.loads(self.report.read_text(encoding="utf-8"))

    def test_failed_source_preserves_all_files_even_when_other_results_exist(self):
        before = self.catalog_files()
        valid = {**DEAL, "id": "separate-offer", "name": "Separate offer"}
        self.assertEqual(self.collect(Result(deals=[valid]), health="unavailable"), 1)
        self.assertEqual(self.catalog_files(), before)
        self.assertEqual(self.diagnostics()["outcome"], "failed")
        self.render.assert_not_called()

    def test_invalid_candidate_cannot_replace_the_catalog(self):
        before = self.catalog_files()
        self.assertEqual(self.collect(Result(deals=[{**DEAL, "discountPercent": 110}])), 1)
        self.assertEqual(self.catalog_files(), before)
        self.assertTrue(self.diagnostics()["rejected"])

    def test_duplicate_or_timestamp_only_results_do_not_touch_catalog_files(self):
        before = self.catalog_files()
        duplicate = {**DEAL, "id": "second-id", "url": DEAL["url"] + "?utm_source=duplicate"}
        rechecked = {**DEAL, "addedOn": "2026-11-30"}
        self.assertEqual(self.collect(Result(deals=[duplicate, rechecked]), as_of=SNAPSHOT.replace(hour=13, minute=30)), 0)
        self.assertEqual(self.catalog_files(), before)
        self.assertEqual(self.diagnostics()["outcome"], "unchanged")
        self.render.assert_not_called()

    def test_valid_empty_response_marks_expiry_without_removing_deals(self):
        self.assertEqual(self.collect(Result()), 0)
        self.assertEqual(collector.load(self.data / "deals.json"), [DEAL])
        self.assertEqual(collector.load(self.data / "catalog.json")["snapshot"], "2026-11-30T14:00:00Z")
        self.assertEqual(self.diagnostics()["availabilityChanges"], 1)
        self.assertEqual(self.diagnostics()["outcome"], "changed")
        archive = collector.load(self.data / "archives/2026/2026-11-30.json")
        self.assertEqual(archive["deals"][0]["availability"], "expired")
        self.render.assert_called_once()

    def test_fresh_observation_can_update_terms_on_the_same_day(self):
        update = {key: value for key, value in DEAL.items() if key != "endsAt"}
        update.update(endsOn="2026-12-02", discountPercent=15)
        self.assertEqual(self.collect(Result(deals=[update])), 0)
        self.assertEqual(collector.load(self.data / "deals.json"), [update])
        self.assertEqual(self.diagnostics()["materialDealChanges"], 1)
