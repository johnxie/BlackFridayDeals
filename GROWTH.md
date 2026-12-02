# Deal Index growth and measurement

## Technical SEO audit · December 1, 2026 IST

Audited the live GitHub Pages site before changing the code. The homepage, AI category, India market page, 2026 archive, sitemap, and project robots file returned HTTP 200. Sampled HTML pages had one H1, canonical HTTPS URLs under `/BlackFridayDeals/`, and existing social metadata. The sitemap listed 65 URLs and included an expired deal detail. Sampled pages contained no JSON-LD. The India page correctly used `noindex` with only global coverage. The project robots file returned 200, and `https://vidhyav656.github.io/robots.txt` returned 404.

This change adds visible breadcrumbs and corresponding BreadcrumbList markup, WebSite identity, CollectionPage markup, and Open Graph site name. Structured data describes visible catalog and navigation facts. Individual ended offers remain readable and are excluded from the sitemap and indexed candidates at build time. Visitors see current expiry labels calculated in the browser. The 2026 archive has a permanent URL and retains the original seasonal entries. Country pages need a specific local offer for indexing. Sparse categories remain browsable while off the sitemap, and a hosting subcategory with the same current offers as the combined guide stays out of the sitemap. Build checks reconcile indexable pages with XML and verify page metadata, heading counts, base paths, and JSON-LD parsing.

The source list keeps its static content and defers layout work for off-screen cards where the browser supports it. Analytics code loads only when enabled. Pages serves the project base, so its robots file is informative and cannot set origin-wide crawl rules. Submit the project sitemap directly in webmaster tools. Google’s site-name feature applies to domain or subdomain homepages, so WebSite markup on this project path does not promise a special site-name result. [Sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) · [Canonical guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) · [Breadcrumb documentation](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb)

## Search Console and Bing owner setup

1. In Google Search Console, add the URL-prefix property `https://vidhyav656.github.io/BlackFridayDeals/`. Choose **HTML tag** and copy only its `content` value.
2. In Bing Webmaster Tools add the same project URL and choose meta tag verification. Copy the `msvalidate.01` content value. You can also import a verified Search Console property if you authorize that connection.
3. In GitHub **Settings → Secrets and variables → Actions → Variables**, create `PUBLIC_GOOGLE_SITE_VERIFICATION` and `PUBLIC_BING_SITE_VERIFICATION` using the real values. The workflow emits each value only in the homepage head. Leave variables empty for tools you do not use.
4. After merging the PR, dispatch **Deploy to GitHub Pages** on `main`. View the public homepage source, confirm the expected tags, and complete verification in each dashboard. Keep the tags in place for periodic checks.
5. Submit `https://vidhyav656.github.io/BlackFridayDeals/sitemap.xml` in both dashboards. Inspect the homepage, the current year archive and one priority guide, then monitor coverage and crawl errors. Request indexing for important new or materially updated pages only.

A domain property requires control of DNS. If a webmaster tool requires its verification file or meta tag at a URL you do not control, verify the project URL with a supported method or use a custom domain you control. [Google ownership verification](https://support.google.com/webmasters/answer/9008080) · [Bing ownership verification](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b) · [Bing sitemap submission](https://www.bing.com/webmasters/help/sitemaps-3b5cf6ed)

## Analytics setup

Measurement and newsletter signup are disabled by default. Set public build variables in GitHub Actions only after selecting services, reviewing retention and access, and publishing any required notice. These values appear in page HTML. Keep private keys on your service.

| Variable | Use |
| --- | --- |
| `PUBLIC_ANALYTICS_ENDPOINT` | Approved HTTPS endpoint accepting a POST with a JSON body sent as `text/plain;charset=UTF-8`. Leave empty to disable. |
| `PUBLIC_PLAUSIBLE_DOMAIN` | Optional. Use the exact domain in an existing Plausible property with its [Events API](https://plausible.io/docs/events-api). Leave empty for the generic event receiver. |
| `PUBLIC_NEWSLETTER_ENDPOINT` | Optional HTTPS endpoint for signup. Leave empty to hide the form. |

Configure your generic receiver to accept requests from the project origin, `https://vidhyav656.github.io`, with no credentials. The payload contains `event`, canonical `path`, and `properties`. Validate event names and property allowlists, rate-limit, discard unnecessary network identifiers from logs, and provide appropriate access and retention controls. The integration sends no cookies or analytics identifiers. Transport still exposes ordinary request metadata such as IP address and user agent to the selected receiver. For Plausible, set its endpoint and verified property domain. The integration sends the documented `name`, `url`, `domain`, and `props` shape. The URL contains only the canonical route and approved campaign values. Create any custom goals and verify events in the dashboard after deployment. No external service account or property has been created for this project.

| Event | What counts |
| --- | --- |
| `page_view` | Page loaded with analytics enabled and browser privacy controls permitting measurement. Plausible receives `pageview`. |
| `search_query` | An exact approved topic phrase after normalization, counted once per page. Arbitrary or personal text and partial typing never enter analytics. |
| `category_click` | Click on a labeled category link, with the catalog category key. |
| `deal_click` | Click to a listing or its merchant link. The `stage` property distinguishes them. |
| `coupon_copy_click` | Click on an enabled copy control, with deal ID. This measures intent. |
| `github_outbound_click` | Outbound GitHub click with placement such as `home` or `about`. A click cannot confirm a star. |
| `submit_deal_click` | Click to the contribution page or the GitHub deal form, distinguished by `stage`. |
| `newsletter_signup_confirmed` | The configured newsletter endpoint confirms a newly subscribed address. Email is excluded from this event. |

The tracker honors Global Privacy Control and Do Not Track. It never transmits arbitrary referrer URLs, query strings, form data, coupon codes, or marketing IDs outside the approved taxonomy. Referral categories come from known hosts and a coarse `other` label. Campaign attribution is attached to the landing page's events and is not persisted across visits.

The newsletter endpoint receives `POST {"email":"..."}` as JSON. Configure CORS for the project origin, rate limiting, validation, deduplication, and any required double opt-in. Reply with a successful HTTP status and `{"status":"confirmed"}` only when the address is newly subscribed. Use `pending` for email confirmation and `already-subscribed` for duplicates. For double opt-in, use provider-confirmed aggregate signups as the source of record. An email sent for confirmation is not a conversion. Retest with owner-controlled addresses and verify successful, pending, duplicate, and failed responses.

## UTM convention

Use lowercase approved slugs. Use `utm_source` for the channel, `utm_medium` for `social`, `email`, or `referral`, `utm_campaign` for the edition or initiative, and `utm_content` for placement. The README uses `github / referral / deal-index-launch / readme`. Supported campaign and placement values live in [measurement.ts](src/lib/measurement.ts). Review and extend those lists before starting a new campaign. Never encode an email, user ID, coupon, or search query in a UTM parameter.

## Content opportunities and calendar

Use these intents as hypotheses. Prioritize them using real Search Console queries once available. No keyword search volumes or expected traffic increases were assumed.

| Intent | Page or publication condition | Timing |
| --- | --- | --- |
| Student software discounts / free IDE for students | Student software guide with Apple, JetBrains, and Setapp evidence. | Check eligibility before each academic intake. |
| Mac app discounts / Mac student software | Mac guide with Apple Creator Studio and Setapp eligibility and billing details. | Review pricing and compatible platforms quarterly. |
| Lifetime SaaS deals / scheduling software single payment | Lifetime SaaS guide with TidyCal and a comparison of one-time and recurring tiers. Add new verified publishers before broadening the claims. | Monthly merchant recheck. |
| AI subscriptions, developer tools, hosting | Existing category URLs. Add comparisons for renewal rates, usage caps, and regional eligibility when evidence exists. | Monthly and around sales. |
| Black Friday deals by country / India, UK, US and other markets | Use country pages with genuine local offers. Global coverage can still be browsed in thin markets. | Refresh the highest-demand markets before seasonal pushes. |
| Christmas software deals 2026 | Publish only after finding promotions explicitly linked to Christmas. Add real IDs under `christmas-software-2026` in [offer-guides.json](data/offer-guides.json). | Review merchant pages December 10–24, 2026. |
| New Year software deals 2027 | Same process using `new-year-software-2027` and records dated to the 2027 edition. | Review December 26, 2026–January 7, 2027. |
| Black Friday 2027 and Cyber Monday 2027 | Keep the 2026 archive. Publish each new edition when the corresponding merchant offers enter the catalog. | Start outreach in October. Sale dates are November 26 and November 29, 2027. |

Official current offers used for the initial guides include [Apple Creator Studio](https://creatorstudio.apple.com/info/student), [JetBrains Student Pack](https://www.jetbrains.com/academy/student-pack/), [Setapp Education](https://app.setapp.com/educational-discount), and [TidyCal](https://tidycal.com/pricing). Evergreen education and lifetime terms have no confirmed sale deadline. They stay separate from the 2026 Black Friday archive.

## Conversion measurement and monthly KPIs

| KPI | Source and definition |
| --- | --- |
| Organic search impressions and clicks | Search Console and Bing export, by landing page and query. Compare calendar periods and compare seasonal years where possible. |
| Indexed priority pages | Count canonical genuinely useful pages indexed, with thin and expired exclusions tracked separately. |
| Search and merchant engagement | Allowed search events, category clicks and merchant-stage deal clicks ÷ measured pageviews. Report the measured portion and note shortened attribution. |
| Returning readership | Use an aggregate returning-visit metric only if the chosen provider makes it available under the approved privacy setup. Otherwise report it as unavailable. |
| GitHub interest | Track GitHub outbound clicks by placement and the real monthly change in total stars from GitHub separately. Net star growth may include unstars and cannot be attributed to individual clicks. |
| Newsletter growth | Newly confirmed subscriptions from the provider. Reconcile immediate confirmation events without counting them a second time. |
| Contributor conversion | Count valid submissions and first-time contributors from GitHub. Compare form clicks as a separate indicator. |
| Data trust | Track priority merchant coverage, corrections, and evidence-backed offers. Recheck your highest-traffic listings before large seasonal releases. |

Record a baseline after configuration, review results monthly, and keep a short experiment log with the date and page changed. Report missing dashboard metrics as unavailable. Update the public star snapshot with `node scripts/star-history.mjs --refresh` when reviewing aggregate GitHub outcomes.
