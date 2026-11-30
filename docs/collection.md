# Deal collection

The Python collector reads the existing source registry, evaluates collection policies, and combines reviewed offer records with results from explicitly approved adapters. The website continues to read `data/deals.json`. No runtime API connection or account is required to browse it.

## Run locally

Use Python 3.12 or newer and Node.js 22.23.4 or newer. The collector only uses Python's standard library.

```sh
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

The client uses an identifying user agent, per-origin pacing, robots checks, bounded responses, and conditional caching. It retries transient failures conservatively and honors long `Retry-After` values by deferring further attempts. Automatic requests stop at redirects and access barriers. Cached results retain their original check date. The cache is local and excluded from Git.

## Review output

| Output | Location |
| --- | --- |
| Source policy, country, category and access status | [Source registry](../data/sources.json) |
| Markdown directory | [Sources by market](../SOURCES.md) |
| Confirmed published deals | [JSON](../data/deals.json) and [CSV](../data/deals.csv) |
| Category exports and dated archives | [Categories](../data/categories) and [Archives](../data/archives) |
| Counts and source limitations | [Validation report](../data/collection/README.md) |
| API discoveries and health | [Discovery links](../data/collection/discovery-links.json) and [Health](../data/collection/health.json) |

The **Collect deals for review** GitHub Actions workflow is manually dispatched. It runs the checks, produces a proposed refresh, and uploads a review artifact. It does not push data, open pull requests, or deploy the website.

## Provider evidence

- [Actually Useful Deals public API](https://www.actuallyusefuldeals.com/api/)
- [GamerPower API](https://www.gamerpower.com/api-read) and [robots.txt](https://www.gamerpower.com/robots.txt)
- [FreeToGame API](https://www.freetogame.com/api-doc) and [robots.txt](https://www.freetogame.com/robots.txt)
- [CheapShark API](https://apidocs.cheapshark.com/) and [robots.txt](https://www.cheapshark.com/robots.txt)
- [IsThereAnyDeal API terms](https://docs.isthereanydeal.com/) and [RSS directory](https://isthereanydeal.com/feeds/)
