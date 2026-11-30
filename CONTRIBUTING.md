# Contribute a deal or source

Search the [season archive](README.md#seasons) and [source directory](SOURCES.md) for the offer or publisher first.

Choose a form to contribute without cloning the repository.

- [Submit a deal](https://github.com/vidhyav656/BlackFridayDeals/issues/new?template=submission.yml) with an official merchant URL and the published terms.
- [Suggest a source](https://github.com/vidhyav656/BlackFridayDeals/issues/new?template=suggest-source.yml) with a public publisher page and its markets or topics.
- [Report an expired or changed deal](https://github.com/vidhyav656/BlackFridayDeals/issues/new?template=report-expired.yml) with the existing record and merchant evidence.

Disclose any affiliation and leave out account details or private coupon codes.

## Good first contributions

See [open good first issues](https://github.com/vidhyav656/BlackFridayDeals/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22). If none are open, start with one of these tasks.

- Check one offer against its merchant page and report a changed expiry or eligibility condition.
- Suggest one relevant source for an [underrepresented market](docs/countries.md) and explain which kinds of deals it publishes.
- Reproduce a keyboard navigation or mobile layout issue and describe the browser, page, and steps.

People who contribute data, documentation, and code are recognized through [GitHub contributors](https://github.com/vidhyav656/BlackFridayDeals/graphs/contributors) and the issues or pull requests that record their work.

## Open your first pull request

Fork the repository on GitHub. Clone your fork and create a branch. You need Git and Node.js 22.23.4 or newer with npm. Run `npm ci` for website changes.

```sh
git clone https://github.com/YOUR-USERNAME/BlackFridayDeals.git
cd BlackFridayDeals
git switch -c add-deal-or-source
```

1. Add or edit the appropriate record in [data/deals.json](data/deals.json) or [data/sources.json](data/sources.json). Use the machine-readable category and market keys in [data/catalog.json](data/catalog.json). Keep an existing record's ID when making a correction.
2. For a new review or verification date later than the current snapshot date, advance `snapshot` in `data/catalog.json` to the actual check time in UTC. Leave `season` as-is during routine submissions.
3. Run the commands below. Review `git diff` and include the changed generated files with your JSON edits.
4. Commit and push your branch to your fork. Open a pull request against `vidhyav656/BlackFridayDeals:main` and include the evidence link and any affiliation.

```sh
npm run build:catalog
npm run check
npm test
```

If validation fails, start with the record ID in the error. Check for duplicate IDs or URLs, unknown catalog keys, a missing source, and dates later than the snapshot. If the catalog is out of date, rerun `npm run build:catalog` and include its changes.

## Add a deal

Check the official merchant page for eligible plans or products, markets, start and end dates, coupon code, and terms such as renewals or minimum spend. Use a direct merchant HTTPS link and write the offer summary in your own words. Affiliate and referral links require a separately documented project decision and visible disclosure.

The `source` must be a reviewed `merchant` or `indie` record. The evidence URL must use the registered source hostname. Pick a deal category listed on the source and markets it covers. For example, `GB` is the United Kingdom, and `GLOBAL` is for broadly relevant listings whose checkout eligibility may vary.

Here is an existing record showing the required fields and common optional fields. Use the actual check date for `verifiedOn` when adding or rechecking an offer.

```json
{
  "id": "jetbrains-individual-2026",
  "source": "jetbrains",
  "name": "JetBrains individual subscriptions",
  "category": "developer-tools",
  "markets": ["GLOBAL"],
  "season": 2026,
  "event": "black-friday",
  "offer": "40% off eligible new subscriptions or upgrades",
  "terms": "Individual plans only. Regular renewals are excluded. See the merchant for multi-year options.",
  "code": "BF2026",
  "startsOn": "2026-11-25",
  "endsOn": "2026-12-02",
  "verifiedOn": "2026-11-29",
  "url": "https://blog.jetbrains.com/blog/2026/11/25/black-friday-2026/"
}
```

Choose `black-friday`, `cyber-monday`, `seasonal`, or `evergreen` for `event`. Use the `On` fields for calendar dates and the `At` fields for exact UTC instants. Omit any start date, end date, or code the merchant did not disclose. Keep expired records in their season. See the [dataset guide](data/README.md) for the optional structured price and renewal fields.

## Add a source

Use a lowercase, hyphen-separated ID. Reuse the `publisher` key if the candidate is a local edition of an existing source. Choose `merchant`, `indie`, `aggregator`, `coupon`, `github`, `reddit`, or `newsletter` for `kind`. The `channels` array includes a `web` entry matching the main URL. Add documented `feed`, `api`, or `newsletter` links when available. Use `null` for `reviewedOn` until you review a public deal-related page or channel.

This existing source shows how a regional edition and a documented discovery channel are recorded.

```json
{
  "id": "mydealz",
  "name": "mydealz",
  "publisher": "pepper",
  "kind": "aggregator",
  "categories": ["ecommerce"],
  "markets": ["DE"],
  "url": "https://help.mydealz.de/help/was-ist-mydealz",
  "reviewedOn": "2026-11-29",
  "channels": [
    { "type": "web", "url": "https://help.mydealz.de/help/was-ist-mydealz" },
    { "type": "newsletter", "url": "https://social.mydealz.de/newsletter/general" }
  ]
}
```
