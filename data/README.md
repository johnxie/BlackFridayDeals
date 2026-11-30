# Dataset and CLI

Download machine-readable files from the [website's Open Data page](https://vidhyav656.github.io/BlackFridayDeals/open-data/) or use the versioned files below. Link to a Git commit or dated archive to make an analysis reproducible.

| File | Contents |
| --- | --- |
| [sources.json](sources.json) · [sources.csv](sources.csv) | Source registry with categories, market codes, review dates and channel links |
| [deals.json](deals.json) · [deals.csv](deals.csv) | Annual offers with official evidence, terms, eligibility and published dates |
| [catalog.json](catalog.json) | Current season, snapshot timestamp, market labels and category labels |
| [seed-crosswalk.json](seed-crosswalk.json) | Original candidate numbers, investigation priority and registry status |
| [Deal schema](schemas/deal.schema.json) · [Source schema](schemas/source.schema.json) | JSON Schema for individual catalog records |
| [Source validation](collection/README.md) · [Collector health](collection/health.json) | Survey results, checked endpoints, and collection counts |
| [Category datasets](categories/) · [Dated archives](archives/) | Category exports and prior snapshots with availability at the time of export |

JSON is the canonical data format. CSV encodes multiple markets or categories with a pipe separator and source channels as JSON. CSV exports prefix potentially executable spreadsheet expressions with an apostrophe. Empty CSV fields correspond to omitted or null JSON values. The deal CSV's `statusAtSnapshot` uses the same stored timestamp as the README tables.

`GLOBAL` means broadly relevant for discovery. Merchant restrictions can still apply. Numeric prices use ISO currency codes and minor units. For example, USD `2988` means $29.88. The price period indicates how often the amount is billed. `renewalMinor` is the published price for a later billing period of the same length.

`startsOn` and `endsOn` are calendar dates. `startsAt` and `endsAt` are UTC instants. A date-only ending is included through the listed UTC day in the CLI. The offer terms may specify a local cutoff. An exact end instant is exclusive. Unknown endings remain visible in the season archive and general CLI output.

```sh
npm run sources -- --market DE --reviewed
npm run deals -- --market SG --season 2026 --as-of 2026-11-29 --active
node scripts/catalog.mjs deals --market SG --season 2026
```

The CLI prints JSON. Source market filters match the exact country or region code. Deal market filters include global offers alongside market-specific offers. `--as-of` accepts a UTC timestamp or a date interpreted at midnight UTC. Without it, deal status is calculated at runtime. The Markdown pages use the stored snapshot so builds are reproducible.

Credit Deal Index and retain the original merchant evidence URL when presenting a record. The [MIT license](../LICENSE) covers project-authored software and documentation. The catalog provides offer facts and original summaries alongside links to third-party evidence. Check each source's terms before reusing publisher content, trademarks, or bulk data. A registry entry or a public URL does not grant permission to scrape or redistribute publisher material.
