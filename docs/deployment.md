# Deploy the Deal Index website

## Local preview

Install Node.js 22.23.4 or newer, then run these commands from the repository root.

```sh
npm ci
npm run check
npm run typecheck
npm test
npm run build
npm run preview
```

Open the local Astro URL with the `/BlackFridayDeals/` path. Use `npm run dev` when you want live reload. Use `npm run build:catalog` after editing the canonical JSON. The site output in `dist/` is suitable for static hosting.

### Browser smoke tests

Run `npm run test:browser` after the build. The smoke tests start a temporary local static server and use an installed Chrome, Chromium, or Edge browser. Set `BROWSER_EXECUTABLE` to a Chromium executable if auto-detection fails. To test an existing preview server, set `SITE_TEST_URL` to its full project URL, including `/BlackFridayDeals/`. Set `SCREENSHOT_DIR` to capture desktop and mobile screenshots.

## GitHub Pages

1. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.
2. Land the site changes on `main` through the repository's pull request process. The Pages workflow triggers on pushes to `main`. You can also run **Deploy to GitHub Pages** manually from the Actions tab.
3. Confirm the build and deployment jobs succeeded and open the Pages environment URL. The production URL is [vidhyav656.github.io/BlackFridayDeals](https://vidhyav656.github.io/BlackFridayDeals/).

The workflow uploads `dist/` and deploys with Pages and OIDC permissions. Pull requests run validation without deploying. No deployment secrets are needed. If you deploy a fork or a custom domain, set `site` and `base` in `site.config.mjs` to match the target origin and path, then rebuild. Update the repository links in `src/lib/catalog.ts` for a fork.

The site includes a sitemap and a project-path robots file. Crawlers normally look for robots.txt at the domain root, which a GitHub Pages project site does not control. Submit the project sitemap directly in Search Console if you manage indexing. [Astro Pages deployment guide](https://docs.astro.build/en/guides/deploy/github/)
