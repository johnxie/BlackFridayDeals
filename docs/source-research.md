# Source discovery and access

The [seed crosswalk](../data/seed-crosswalk.json) records all 140 supplied candidates, their investigation priority, and their registry disposition. BFAds is recorded as legacy-unconfirmed because the research located historical material and availability reports without establishing a current first-party publication. Use the source catalog for ongoing curation and the crosswalk to reconcile original candidates. [Historical BFAds release](https://www.prnewswire.com/news-releases/bfadsnet-releases-must-have-black-friday-app-for-holiday-shoppers-in-2016-300354138.html)

The registry includes official merchants, independent developers, aggregators, coupon publishers, GitHub lists, Reddit communities and newsletters. Discovery prioritized dedicated seasonal pages, current publisher evidence, localized sale coverage, and primary documentation for feeds or APIs. A review date means a public deal-related page, channel, or documentation was located. Homepages and other leads with no review date need confirmation. The publisher field groups known related brands and communities as a working estimate. The grouped count does not establish ownership or editorial independence.

## Regional findings

| Markets | Starting points |
| --- | --- |
| United States and Canada | [Slickdeals seasonal index](https://slickdeals.net/sift/black-friday-deals/), [DealNews electronics](https://www.dealnews.com/c142/Electronics/f1676/Black-Friday/), [Best Buy Canada](https://www.bestbuy.ca/en-ca/collection/shop-all-deals/16074) |
| India | [DesiDime seasonal roundup](https://www.desidime.com/news/black-friday-sale-offers-deals-2026), [Flipkart sale page](https://www.flipkart.com/black-friday-sale-store) |
| United Kingdom and Australia | [hotukdeals](https://help.hotukdeals.com/help/how-does-hotukdeals-work), [OzBargain event](https://www.ozbargain.com.au/pages/black-friday/1000), [Finder](https://www.finder.com.au/black-friday-deals) |
| Germany, France and Spain | [mydealz](https://help.mydealz.de/help/was-ist-mydealz), [Dealabs newsletter](https://social.dealabs.com/newsletter/general), [Chollometro's Black Friday page](https://www.chollometro.com/evento/black-friday) |
| Brazil and Mexico | [Promobit seasonal offers](https://www.promobit.com.br/black-friday/), [Pelando coupon example](https://www.pelando.com.br/d/todos-os-cupons-da-black-friday-da-amazon-d949), [Amazon México Buen Fin](https://vender.amazon.com.mx/buen-fin) |
| Singapore and UAE | [HardwareZone](https://www.hardwarezone.com.sg/deals/black-friday-sale-best-tech-deals-singapore), [Amazon Singapore](https://www.aboutamazon.sg/news/retail/the-amazon-black-friday-sale-is-here-up-to-40-off-hundreds-of-thousands-of-deals), [noon Yellow Friday](https://www.noon.com/uae-en/yellow-friday-sale-offers/), [Expedia UAE](https://www.expedia.ae/blackfriday) |
| Software, games and independent developers | [Indie App Sales](https://indieappsales.com/blog/black-friday-2026-edition), [SaaS Friday Deals](https://saasfridaydeals.com/about/), [Class Central](https://www.classcentral.com/report/online-courses-deals-black-friday-cyber-monday/), [GitKraken](https://www.gitkraken.com/black-friday-2026) |

Check local language, shipping, tax, signup country, storefront and the merchant's time zone. Seasonal names such as Buen Fin and Yellow Friday have their own timing. Flight Centre illustrates the need to read the body as well as the headline because the inspected page combined a 2026 title with 2025 sale dates. [Flight Centre sale page](https://www.flightcentre.com.au/deals/black-friday)

## Machine-readable access

| Channel | Discovery result | Integration decision |
| --- | --- | --- |
| OzBargain RSS | The community documents public new and front-page deal feeds. | Evaluate polling and reuse terms. Use the known feed URL as a discovery lead. [Feed guidance](https://www.ozbargain.com.au/wiki/help%3Agetting_started) |
| IsThereAnyDeal | Provides public RSS and a documented API. | Evaluate attribution, coverage and API credentials before enabling a connector. [RSS](https://isthereanydeal.com/feeds/) · [API specification](https://github.com/IsThereAnyDeal/API/blob/master/dist/openapi.yaml) |
| eBay Deal API | Developer program documents a dedicated deals endpoint and marketplace behavior. | Confirm program access, marketplace support and display terms. [eBay Deal API](https://developer.ebay.com/api-docs/buy/api-deal.html) |
| Keepa | Documents how its deals API is accessed and queried. | Confirm credentials, budget, and allowed display and retention before integration. [Keepa API](https://keepa.com/api-docs/deals.html) |
| Reddit | The seed includes deal and practitioner communities. Public threads are leads for manual discovery. | Any automated integration depends on the provider's access and use terms. [Reddit access guidance](https://support.reddithelp.com/hc/en-us/articles/14945211791892-Developer-Platform-Accessing-Reddit-Data) · [Data API terms](https://redditinc.com/policies/data-api-terms) |
| Newsletters | Several publisher-owned subscription pages provide public discovery entry points. | Read public edition pages manually and obtain permission before ingesting or redistributing content. [mydealz](https://social.mydealz.de/newsletter/general) · [hotukdeals](https://social.hotukdeals.com/newsletter/general) · [Dealabs](https://social.dealabs.com/newsletter/general) |
| GitHub lists | Public lists provide product leads and links to authoritative offer terms. | Respect upstream licenses and use merchant evidence for a new record. [Competitor review](audit.md#competitor-review) |

When evaluating an integration, record its permitted method, documentation and terms, attribution, quota, and retention. Prefer a publisher-supported feed or API when it suits the use case. Check the site's terms and robots directives before considering automated HTML access. Back off on errors and honor provider limits. Keep the current importer editorial until an access method and reuse basis are documented.
