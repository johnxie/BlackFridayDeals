# Deal collection

The Python collector reads the existing source registry, evaluates collection policies, and combines reviewed offer records with results from explicitly approved adapters. The website continues to read `data/deals.json`. No runtime API connection or account is required to browse it.

## Run locally

Use Python 3.12 or newer and Node.js 22.23.4 or newer. The collector only uses Python's standard library.

```sh
npm ci
python -m unittest discover -s collector/tests
python -m collector refresh
python -m collector refresh --network
python -m collector refresh --network --publish
npm run check
```

A refresh without `--publish` prints its projected counts. A published refresh writes JSON, CSV, Markdown, category files, dated archives, and a validation report in the working copy. Review the diff before opening a pull request. Existing offers survive failed source checks. A known expiry is evaluated against the snapshot time, and an unknown expiry stays unknown. The same date's archive represents the last published snapshot for that date.

Use `python -m collector research --network --count 190` to recheck candidate source URLs, robots rules, and policy links. The survey checks robots first and then one public evidence page where permitted, with at most one same-site redirect. It uses source records and the candidate crosswalk to prioritize known deal publishers. A publisher's reviewed offer page, documented deal API, or recognizable deal content confirms relevance. A reachable home page alone does not.

## Publication and access

- **Manual** means an editor checked merchant evidence and recorded the offer facts, terms, and deadline where known. Keep the original link and the day of the check. Merchant links with unavailable automated access can still have separately documented manual evidence.
- **Link-only** means a URL is kept for discovery. A public page, a provided feed, or an accessible robots file does not establish permission to republish offers.
- **API** is enabled for the documented Actually Useful Deals discovery endpoint. The collector requests up to 20 active records and saves the provider's page links. Its price data and editorial descriptions are excluded from the public deals dataset.
- **RSS and HTML** adapters require explicit endpoint and reuse evidence in the registry before any request. RSS imports links. The HTML adapter only parses merchant-published structured offers with an explicit sale price, comparison price, in-stock status, and deadline. This release has no permission-confirmed production RSS or HTML endpoint.
- **Restricted APIs** include GamerPower, FreeToGame, and CheapShark. Their public robots rules disallow the API paths. IsThereAnyDeal also has a competitive-use restriction. The collector does not request those endpoints.

The client uses an identifying user agent, per-origin pacing, robots checks, bounded responses, and conditional caching. Set `minIntervalSeconds` on an entry in `collector/adapters.json` when a publisher requires a longer minimum between requests. The client also honors longer robots crawl delays and stops retrying for that run when a `Retry-After` exceeds its wait budget. Automatic requests stop at redirects and access barriers. Cached results retain their original check date. The cache is local to the runner and excluded from Git.

## Review output

| Output | Location |
| --- | --- |
| Source policy, country, category and access status | [Source registry](../data/sources.json) |
| Markdown directory | [Sources by market](../SOURCES.md) |
| Confirmed published deals | [JSON](../data/deals.json) and [CSV](../data/deals.csv) |
| Category exports and dated archives | [Categories](../data/categories) and [Archives](../data/archives) |
| Counts and source limitations | [Validation report](../data/collection/README.md) |
| API discoveries and health | [Discovery links](../data/collection/discovery-links.json) and [Health](../data/collection/health.json) |

## Scheduled collection

**Collect deals for review** runs on `main`. The default schedule is 00:23, 04:23, 08:23, 12:23, 16:23, and 20:23 UTC from Black Friday through Cyber Monday, inclusive. The calendar derives Black Friday from the fourth Thursday in November and handles Cyber Monday in December. Outside the window, collection runs daily at 12:23 UTC. You can also use **Actions → Collect deals for review → Run workflow** on `main` at any time.

Set optional repository variables under **Settings → Secrets and variables → Actions → Variables**.

| Variable | Default | Accepted values |
| --- | --- | --- |
| `DEALS_OFFSEASON_CADENCE` | `daily` | `daily` or `weekly` for Mondays |
| `DEALS_SALE_EARLY_DAYS` | `0` | `0`–`7` days before Black Friday |
| `DEALS_SALE_LATE_DAYS` | `0` | `0`–`5` days after Cyber Monday |

GitHub can delay scheduled runs and can disable schedules after 60 days of inactivity in a public repository. The calendar uses the runner's UTC date. [GitHub Actions schedule behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

The workflow validates the starting catalog, checks only approved endpoints, deduplicates incoming offers, and computes availability from known deadlines. Existing deals stay in the catalog and archives, including expired offers. If any approved endpoint fails, is blocked, or returns rejected data, the run fails and the existing catalog stays in place. An empty successful response can still produce an expiry update. Timestamp-only checks, duplicate offers, and link-only discoveries produce diagnostics without a catalog patch. Currently, the enabled API provides discovery links. A new offer can enter a proposed catalog through a reviewed editorial entry or a source with explicit publication permission.

Successful runs with material offer or availability changes regenerate JSON, CSV, README tables, and related exports. The workflow tests and builds the proposed site before uploading `deal-catalog-review`. Source results and discovery links are available separately in `deal-collection-diagnostics`. Artifacts are kept for 14 days. The workflow uses a read-only token and leaves repository commits, pull requests, and releases under maintainer control.

### Review a catalog update

Download and extract `deal-catalog-review` from a successful run. Create a branch based on the commit in `base-commit.txt`, then apply the patch and rebase if `main` has moved.

```sh
git fetch origin
git switch -c review/deal-refresh "$(cat /path/to/base-commit.txt)"
git apply --check /path/to/catalog.patch
git apply --index /path/to/catalog.patch
npm ci
npm run check
git diff --cached
```

Review the evidence and commit the patch once satisfied. If the rebase conflicts with a newer deal snapshot, rerun collection against current `main` to produce a fresh patch. Open a normal pull request and follow the [Pages release instructions](deployment.md) after it lands.

The README and website show the timestamp of the last successful catalog update included in their data. Check the Actions history or a run's diagnostics for the time and result of a later check without a data update.

## Provider evidence

- [Actually Useful Deals public API](https://www.actuallyusefuldeals.com/api/)
- [GamerPower API](https://www.gamerpower.com/api-read) and [robots.txt](https://www.gamerpower.com/robots.txt)
- [FreeToGame API](https://www.freetogame.com/api-doc) and [robots.txt](https://www.freetogame.com/robots.txt)
- [CheapShark API](https://apidocs.cheapshark.com/) and [robots.txt](https://www.cheapshark.com/robots.txt)
- [IsThereAnyDeal API terms](https://docs.isthereanydeal.com/) and [RSS directory](https://isthereanydeal.com/feeds/)
