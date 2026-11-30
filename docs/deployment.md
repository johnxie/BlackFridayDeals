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
2. In **Settings → Actions → General**, allow GitHub-authored actions and keep the default workflow token read-only. Actions are pinned to full commits. Dependabot proposes version updates for review.
3. In **Settings → Environments → github-pages**, restrict deployment to `main`. Set required reviewers if available and you want a second approval before a release.
4. Land changes on `main` through the repository's pull request process. In **Actions → Deploy to GitHub Pages**, click **Run workflow** and select `main`.
5. Confirm the build and deployment jobs succeeded and open the Pages environment URL. The production URL is [vidhyav656.github.io/BlackFridayDeals](https://vidhyav656.github.io/BlackFridayDeals/).

Manual deployment is the default. To opt into deployment on reviewed pushes to `main`, create the repository variable `PAGES_AUTO_DEPLOY` with value `true` under **Settings → Secrets and variables → Actions → Variables**. The deployment job checks that its commit is still the current head of `main` before publishing.

The build runs the catalog checks, website tests, type checking, and link-checked production build before uploading `dist/`. Only the deployment job receives Pages and OIDC write access. Pull requests run **Catalog / check** with read-only access. You can make that check required in the branch rule for `main`. No deployment secrets are needed. For a fork or custom domain, update `site.config.mjs` and the repository links used by Astro and the README generator. [GitHub Pages publishing setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

The site includes a sitemap and a project-path robots file. Crawlers normally look for robots.txt at the domain root, which a GitHub Pages project site does not control. Submit the project sitemap directly in Search Console if you manage indexing. [Astro Pages deployment guide](https://docs.astro.build/en/guides/deploy/github/)
