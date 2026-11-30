# Deal Index launch and growth kit

Use these drafts after the website update has been deployed. Replace bracketed details with facts you verified. Review current community rules before posting, disclose that you maintain Deal Index, and reply in your own voice. Ask for feedback or corrections. Send outreach individually to people whose work is relevant, and end the conversation if they decline.

- Website · https://vidhyav656.github.io/BlackFridayDeals/
- Current season · https://vidhyav656.github.io/BlackFridayDeals/black-friday/2026/
- Open data · https://vidhyav656.github.io/BlackFridayDeals/open-data/
- GitHub · https://github.com/vidhyav656/BlackFridayDeals

## GitHub and search discovery

Keep the repository About link pointed at the live website. Suggested description: “Community-maintained Black Friday and Cyber Monday deals for AI tools, developer tools, SaaS, and software, with merchant evidence, regional filters, and downloadable data.”

Recommended topics for **Repository → About → Edit**:

`black-friday`, `black-friday-deals`, `cyber-monday`, `cyber-monday-deals`, `deals`, `ai-tools`, `developer-tools`, `saas`, `lifetime-deals`, `open-data`, `awesome-list`, `astro`

Upload [the social preview PNG](public/social.png) under **Settings → Social preview**. It is also the website’s Open Graph image. Use [the desktop screenshot](docs/screenshots/homepage-desktop.png) and [the mobile screenshot](docs/screenshots/homepage-mobile.png) for launch listings. [GitHub topic settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics) · [GitHub social preview settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview)

Submit the [project sitemap](https://vidhyav656.github.io/BlackFridayDeals/sitemap.xml) in Search Console if you control verification. Link visitors to the page that answers their question. Use the AI, developer, SaaS, or lifetime category when sharing a narrow example. Keep each edition’s year URL stable. Keep empty category or market pages navigable and out of the sitemap until they contain relevant listings. [Google Search spam policies](https://developers.google.com/search/docs/essentials/spam-policies)

The [star history chart](docs/star-history.svg) begins with a confirmed aggregate GitHub observation on November 30, 2026. GitHub did not provide earlier timestamps through the public stargazer endpoint. Run `node scripts/star-history.mjs --refresh` to record today’s UTC count, review the diff, and commit both chart files together. GitHub stars indicate interest in the repository.

## LinkedIn launch announcement

I’m building Deal Index, an open-source directory for Black Friday and Cyber Monday offers on AI tools, SaaS, developer software, hosting, and more.

The part I kept needing as a buyer was the merchant’s actual terms. A headline discount tells me very little about renewal pricing, plan eligibility, or whether the offer is available in my country. Deal Index keeps those details with the merchant link and records the date it was checked.

You can search by product or market, save deals in your browser, and download the JSON or CSV. The yearly archive keeps past offers available as reference.

If you try it, tell me which offer detail would save you the most time at checkout.

Browse Deal Index: https://vidhyav656.github.io/BlackFridayDeals/

## X launch post

I built Deal Index, an open-source Black Friday and Cyber Monday directory for AI tools, developer software, and SaaS. Check merchant terms, filter by country, or download the catalog. What offer detail do you always have to dig for?

https://vidhyav656.github.io/BlackFridayDeals/

### X thread

1. I built Deal Index to make seasonal software offers easier to check. Browse Black Friday and Cyber Monday offers with merchant links, published terms, and market eligibility. https://vidhyav656.github.io/BlackFridayDeals/
2. A discounted first year can change the comparison. The catalog keeps published renewal terms and exact deadlines when the merchant provides them. Unknown endings are labeled.
3. Each year gets an archive. Anyone can download the JSON or CSV and compare offers against a dated snapshot. https://vidhyav656.github.io/BlackFridayDeals/open-data/
4. If a listing changed or your market is missing, there are short forms for corrections, deals, and source suggestions. A single public merchant link helps. https://vidhyav656.github.io/BlackFridayDeals/submit/

## Reddit drafts

Check the subreddit’s rules and use a permitted showcase or feedback thread where applicable. Pick the community whose discussion fits and post one tailored version there. [r/SideProject rules](https://www.reddit.com/r/SideProject/about/rules) · [r/opensource rules](https://www.reddit.com/r/opensource/about/rules)

### r/SideProject

**Title:** I made a Black Friday deal directory that keeps the fine print and old offers

I maintain Deal Index, a small static website for comparing seasonal software and developer offers. I started it after repeatedly opening merchant tabs to find when a discount ended or whether it covered renewals.

The site has search, market filters, and in-browser bookmarks. Each listing links to the merchant and shows its published terms and deadlines when available. Expired entries stay in the yearly archive for comparison.

I’d like to know whether the market filter is understandable when it also shows global offers. If you browse from outside the US, what would make that page more useful?

https://vidhyav656.github.io/BlackFridayDeals/

### r/opensource

**Title:** Feedback wanted on an open Black Friday deal dataset and its source policy

I maintain Deal Index. The repository has JSON and CSV exports, dated snapshots, and a public source registry. The collector checks only explicitly approved endpoints. A failed refresh leaves the previous catalog in place. New catalog output goes through review before publication.

I’m looking for feedback on provenance: what should a reusable deal record contain beyond the merchant URL, reviewed date, market, and terms? A short schema or documentation review would help.

https://github.com/vidhyav656/BlackFridayDeals

## Hacker News Show HN

Use this draft as a briefing and write the submitted text in your own words. Link to the working site so readers can try it immediately. [Show HN guidelines](https://news.ycombinator.com/showhn.html) · [Hacker News guidelines](https://news.ycombinator.com/newsguidelines.html)

**Title:** Show HN: An open Black Friday deal catalog with merchant evidence and dated CSVs

**URL:** https://vidhyav656.github.io/BlackFridayDeals/

I built a small directory for checking sale terms on AI tools, SaaS, and developer software. It keeps the merchant URL and checked date, labels unknown deadlines, and preserves expired offers in an annual archive. The site is static and you can use it without an account.

The catalog is downloadable as JSON or CSV. Refreshes go through review so a failed source check does not erase previous offers. I’d be interested in feedback on what the dataset needs for comparing recurring software prices across seasons.

## Product Hunt launch description

**Name:** Deal Index

**Tagline:** Open Black Friday and Cyber Monday deal directory

**Description:** Browse AI tool, developer software, SaaS, hosting, and lifetime offers with merchant links, published terms, and market filters. Save deals in your browser, revisit yearly archives, or download the catalog as JSON and CSV. Suggest an offer or flag an expired listing through GitHub.

**Maker comment:** I started Deal Index because I wanted sale listings that kept the merchant’s eligibility and renewal terms beside the headline discount. Try filtering by your country and opening a listing. What’s the first detail you’d want to see before visiting the merchant?

[Product Hunt launch guidance](https://help.producthunt.com/en/articles/17734384-5-how-to-promote-your-launch-and-what-to-avoid)

## DEV technical article

### How we built a static deal directory that keeps the evidence

A deal listing changes over time. A headline discount might apply to one plan, one country, or one billing period. The published deadline may be an exact instant, a calendar date, or unknown. Deal Index models these differences in JSON so the website and downloads can show people what the merchant actually published.

#### Keep merchant facts in the record

A deal has a stable ID, a source, a market list, a verification date, and the merchant URL. If we know that an offer ends at a specific instant, we write an exact UTC timestamp. If the merchant publishes only a date, we preserve that distinction and show the published terms alongside it.

#### Build the site from the same data people can download

Astro renders HTML from the catalog. Browser code handles search and filters, and local storage remembers bookmarks. A generator builds Markdown tables and CSV exports from the same records. The date stored with the catalog makes those exports reproducible. The site can be served from GitHub Pages without a database.

#### Treat collection as a proposal

The Python collector checks access and reuse evidence before requesting an approved endpoint. It respects configured request intervals and robots rules. An API that permits link discovery contributes leads for review. If an approved source fails, the workflow keeps the previous catalog. Only meaningful changes generate a proposed patch, and the website is built before a maintainer reviews it.

#### Try it with your own comparison

Open the [data page](https://vidhyav656.github.io/BlackFridayDeals/open-data/) and download a dated archive. Pick a market and compare the offer period with what the merchant says about renewals. The repository’s CLI can reproduce an active-window filter for a particular date:

```sh
npm ci
npm run deals -- --market GB --category developer-tools --season 2026 --as-of 2026-11-30 --active
```

If an eligibility rule is hard to represent, open a GitHub issue with the public evidence. The dataset is most useful when someone can independently check what it says.

## Indie Hackers announcement

I’m building Deal Index, an open-source directory for seasonal software offers.

The project is a static Astro site with a JSON catalog, yearly archives, and a small Python collector. My focus is the part after someone clicks the discount: can they tell what renews, whether their country qualifies, and when the terms change?

For founders who have run a sale, what information do you find yourself explaining repeatedly in customer support? I’d like the submission form to capture the details people actually look for.

https://vidhyav656.github.io/BlackFridayDeals/

## Newsletter outreach template

**Subject:** A source-backed seasonal software deals directory for [newsletter]

Hi [first name],

I enjoyed your [specific issue or recurring section], especially [one relevant detail]. I maintain Deal Index, an open-source Black Friday and Cyber Monday directory with merchant links, published deadlines, market filters, and downloadable data.

If you’re preparing a seasonal software roundup, the [relevant category or market URL] might help readers verify an offer before buying. The open data page also has downloadable JSON and CSV.

Feel free to use it if it fits. If you spot a stale listing, I’d appreciate the correction.

[Your name] · Deal Index

## SaaS founder outreach template

**Subject:** Can I verify the public terms for [product’s offer]?

Hi [first name],

I maintain Deal Index, a community directory of seasonal software offers. I found [public page] and wanted to confirm [one eligibility, renewal, or deadline question] before adding a record.

If there’s a better public terms page, could you point me to it? You can also submit the details through the [deal form](https://github.com/vidhyav656/BlackFridayDeals/issues/new?template=submission.yml). We link to merchant evidence and review every submission against the same criteria.

Thanks,

[Your name] · Deal Index

## 30-day organic growth plan

| Days | Work | What to measure |
| --- | --- | --- |
| 1–3 | Deploy the discovery pages, verify the sitemap, check issue links signed out, and record the starting repo and catalog figures. | Valid indexed candidates, baseline stars, offers within windows, open contributions |
| 4–7 | Ask a shopper and a contributor to find one offer and report a correction. Fix their biggest obstacles. Share the LinkedIn post and X thread from your own accounts. | Completed tasks, useful feedback, issues filed |
| 8–14 | Pick one permitted community thread. Publish the technical article using a reproducible example. Ask a relevant newsletter editor once if a specific page fits their readers. | Relevant referrals where measurable, actionable replies, merged first-time contributions |
| 15–21 | Improve weaker category or market coverage using public evidence. Review expiry reports promptly and thank contributors on their issues or pull requests. | Median time to first response, corrected listings, contributors who return |
| 22–27 | Update screenshots only if the interface changed. Prepare the next season archive and choose one topic or page to improve based on genuine search queries. | Search impressions and clicks if verified, archive visits if available, missing-market feedback |
| 28–30 | Review what helped people find or submit usable offers. Publish a brief project update summarizing verified changes and next tasks. | Changes from baseline, catalog evidence quality, useful contributions per outreach channel |

Use GitHub repository insights and Search Console when available. Record the measurement window and use “unavailable” when a metric is missing. Treat return visits as unmeasured unless you have appropriate analytics. Never tie access to a star, vote, or share.
