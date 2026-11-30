# Working on Deal Index

- The public site is an Astro static build under `src/`. GitHub Pages serves it at `/blackfridaydeals/`. Use the URL helpers in `src/lib/catalog.ts` for internal links and assets.
- Keep `data/deals.json` and `data/sources.json` canonical. Change a deal only with merchant evidence. Omit fields for unpublished prices, codes, and dates. Keep related records and historical data intact.
- Run `npm run build:catalog` after changing the canonical data or catalog renderer. Commit the generated Markdown and CSV changes alongside their inputs.
- Run `npm ci`, `npm run check`, `npm run typecheck`, `npm test`, and `npm run build` before proposing changes. Browser smoke-test instructions are in [docs/deployment.md](docs/deployment.md).
- Keep website functionality usable with keyboard and touch. Keep core content in HTML and use client JavaScript for interactive enhancements.
- Never commit credentials or build artifacts. The website needs no database, private API key, or paid service.
