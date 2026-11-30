# Launch readiness checklist

Audit date: 2026-11-30 UTC. Baseline main commit: `26addf3`. The release candidate is on `fix/launch-readiness`; GitHub Pages was inspected separately.

## Release status

The audit found that Pages was serving an older revision and both season routes returned HTTP 404. The Pages deployment from `454cb4c` resolved the mismatch. Post-deploy checks passed for the 2026 page, canonical URL, sitemap, catalog download, custom 404, and browser smoke suite. All three contribution forms opened with their expected required fields. [Pages deployment](https://github.com/vidhyav656/BlackFridayDeals/actions/runs/46449811931)

The hosted collector succeeded, uploaded source diagnostics, and found zero offer or availability changes. The post-deploy accessibility scan then found a brief drop in deal-title contrast while switching to the light theme. The follow-up fix switches the text and background colors together. Review the remaining launch checks below. [Hosted collection run](https://github.com/vidhyav656/BlackFridayDeals/actions/runs/46449944443)

## High-priority findings

| Finding | Disposition |
| --- | --- |
| Pages serves a revision older than the discovery update | Resolved by the verified Pages deployment. |
| Deal titles briefly lose contrast while switching to the light theme | Color transitions removed. A browser regression check guards against separate text and background transitions. |
| Homepage statistics trigger serious description-list accessibility violations | Fixed in the candidate by keeping each statistic's term and value in a valid description-list group. |
| Date-only offers remained active for 12 hours past the CSV and collector cutoff | Fixed. The website now applies the documented UTC day boundary. Ended and upcoming listings retain merchant evidence and stop presenting a redeemable coupon action. |
| Namecheap's `.ai` deal omitted the minimum term | Fixed. The record identifies the annual USD rate and the two-year minimum. [Merchant terms](https://www.namecheap.com/domain-web-hosting-ssl-deals/black-friday/) |
| Editorial validation accepted duplicate offers and sale prices above the comparison price | Fixed. Checks reject same-offer records with different IDs, inconsistent price relationships, and non-public evidence hostnames. Distinct product variants remain valid. |
| Proton's general landing page did not reliably expose the listed prices | Updated both records to use the direct promotion page. It confirms first-year and renewal charges and conditions for new users. [Proton merchant evidence](https://proton.me/mail/black-friday) |

## Deal and link evidence

- Reviewed 37 offer records across 18 distinct original merchant URLs. At the audit snapshot, 33 records were inside a published window, one was ended, and three had no confirmed end date. No duplicate offers matched the catalog's identity and evidence rules.
- A bounded, robots-aware URL check returned HTTP 200 for 11 merchant URLs. Two returned HTTP 403, one returned HTTP 429, three had unavailable robots checks, and one response could not be read within the audit limits. No merchant URL returned a confirmed HTTP 404. These results describe this QA environment.
- Compared all 10 records with structured prices against publisher evidence. The 8 Namecheap rates and the 2 Proton annual charges matched the published amounts. Corrected the `.ai` minimum term and identified Proton's monthly comparison basis and separate annual renewal amounts.
- JetBrains publishes its coupon on its [offer page](https://blog.jetbrains.com/blog/2026/11/25/black-friday-2026/). Namecheap publishes one registration code shared by its eight listings. HOL's code is documented in its [vendor submission](https://github.com/vidhyav656/BlackFridayDeals/pull/1). HOL's product page did not expose the code, so the listing now states that current redemption has not been independently confirmed.
- This audit verified public disclosures, including the found prices and coupon references. Regional checkout redemption, stock and taxes remain unverified. The 506-entry source registry includes research leads and unavailable sources. The link probe focused on offer evidence, rather than crawling every registry link. [Source validation report](data/collection/README.md)

## Engineering and browser evidence

The candidate passed 11 Node tests and 19 Python tests. The build checked 93 HTML pages and 132 unique internal paths. Chrome found no horizontal overflow on the tested mobile routes. Axe reported zero violations across eight candidate routes at desktop and mobile viewports, plus the desktop light-theme homepage. The same scan had found serious homepage issues on the live release.

[Candidate mobile homepage](docs/screenshots/launch-qa/homepage-mobile.png) · [Candidate desktop season page](docs/screenshots/launch-qa/black-friday-2026-desktop.png)

| Area | Evidence |
| --- | --- |
| Build and internal links | Lockfile install, schema and catalog validation, Astro type checking, and the link-checked production build. |
| Search and filters | Chrome smoke tests cover keyboard navigation, search, market and category filters, budget and currency, discount, sort, saved deals, clipboard, share, themes, and contribution links. |
| Mobile and accessibility | Desktop and mobile Chrome tests include 390 px and 320 px layouts. Axe-core 4.11.1 checks cover the homepage, deal list, AI category, Canada, source directory, submissions, open data, and the candidate's season landing page. |
| Performance | Chromium lab measurements on the live site recorded about 1.01 s desktop homepage LCP and 0.52 s at a mobile viewport, unthrottled. The live homepage HTML response transferred about 12 kB and the deals page about 15 kB, including navigation headers. This is a lab sample on one connection. Field performance remains unmeasured. |
| SEO and Pages | Checked titles, canonicals, Open Graph, sitemap, and base-path links. Live project-path robots returned HTTP 200 and origin-root robots returned 404. The project path cannot supply the origin-wide crawler rules. Verify the updated sitemap directly after deployment. |
| GitHub Actions | Main's [Catalog run](https://github.com/vidhyav656/BlackFridayDeals/actions/runs/46443341813) passed. Actionlint and mocked collector failure, deduplication, expiry handling, scheduling, and patch behavior passed locally. The public Actions API returned zero collection runs on `main` at audit time. A hosted collection run and current Pages deployment remain release steps. |
| Secrets and dependencies | Gitleaks 8.30.1 reported zero leaks in the fetched Git history, with secret values always redacted. npm audit returned zero known advisories for the locked dependency tree. Python collector uses the standard library. |
| Scraped content | Checked approved adapters, robots and access gates, HTTPS and evidence validation, bounded responses, RSS entity rejection, text escaping, inline JSON serialization, and spreadsheet formula protection. The live homepage did not send a Content Security Policy response header. |
| Source permissions and licensing | The only approved network adapter returned HTTP 200 with 20 discovery links and zero publishable offers. Other sources retain their recorded policy status. The MIT license and data guide distinguish project software and documentation from third-party terms. [Approved discovery API](https://www.actuallyusefuldeals.com/api/) · [Data guide](data/README.md) |
| README and contribution | Reviewed the first-visit path from README to website, category and market guides, Open Data, the contribution guide, and all three issue form links. GitHub form submission is a manual release check. |

## Maintainer sign-off

- [x] Land and deploy the original QA fixes. Verify the deployment commit, 2026 season page, sitemap, canonical URL, deal download, custom 404, and browser smoke suite. [Deployment guide](docs/deployment.md)
- [x] Confirm a successful **Collect deals for review** run on GitHub-hosted runners and verify the source diagnostics artifact. Keep publication permissions explicit for each adapter.
- [ ] Recheck the HOL code and priority merchant listings whose public checks were blocked or inconclusive. Review the relevant markets and signed-out eligibility shortly before promotion. If a merchant cannot substantiate a claim, clarify or withhold that claim.
- [ ] Sign off on the data reuse terms and proposed hosting use for this public editorial directory. Review the GitHub Pages limits before adding checkout, affiliate features, or other transaction-facing functionality. [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
- [ ] Open the three issue forms with a normal contributor account. Verify required fields and the review route. Confirm the README preview and repository social preview after the release.
- [ ] Record a manual assistive-technology pass on the updated site. Automated accessibility tooling covers a subset of the experience.
