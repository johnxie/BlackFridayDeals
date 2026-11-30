"""Gate collection using the sale calendar, regardless of cron date ranges."""
import argparse
from datetime import UTC, date, datetime, timedelta
import os

PULSE = "23 0,4,8,16,20 16-30 11 *"
DECEMBER_PULSE = "23 0,4,8,16,20 1-7 12 *"
DAILY = "23 12 * * *"


def sale_window(year: int, early_days: int, late_days: int) -> tuple[date, date]:
    november = date(year, 11, 1)
    fourth_thursday = november + timedelta(days=(3 - november.weekday()) % 7 + 21)
    black_friday = fourth_thursday + timedelta(days=1)
    cyber_monday = black_friday + timedelta(days=3)
    return black_friday - timedelta(days=early_days), cyber_monday + timedelta(days=late_days)


def should_collect(today: date, trigger: str, cadence: str, early_days: int, late_days: int) -> bool:
    if cadence not in {"daily", "weekly"} or not 0 <= early_days <= 7 or not 0 <= late_days <= 5:
        raise ValueError("Use daily or weekly, 0–7 early days and 0–5 late days")
    if trigger == "manual":
        return True
    if trigger not in {PULSE, DECEMBER_PULSE, DAILY}:
        raise ValueError("Unknown collection cron. Update collector/schedule.py alongside the workflow.")
    start, end = sale_window(today.year, early_days, late_days)
    if start <= today <= end:
        return True
    return trigger == DAILY and (cadence == "daily" or today.weekday() == 0)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("trigger")
    args = parser.parse_args()
    try:
        enabled = should_collect(
            datetime.now(UTC).date(), args.trigger,
            os.environ.get("OFFSEASON_CADENCE") or "daily",
            int(os.environ.get("SALE_EARLY_DAYS") or "0"),
            int(os.environ.get("SALE_LATE_DAYS") or "0"),
        )
    except ValueError as error:
        parser.error(str(error))
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
        print(f"enabled={str(enabled).lower()}", file=output)


if __name__ == "__main__":
    main()
