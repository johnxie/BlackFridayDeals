import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { basename, extname, join, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';
import * as config from '../site.config.mjs';

const possibleBrowsers = process.platform === 'win32'
  ? ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']
  : process.platform === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
const executablePath = process.env.BROWSER_EXECUTABLE ?? possibleBrowsers.find(existsSync);
if (!executablePath) throw new Error('Set BROWSER_EXECUTABLE to an installed Chromium browser.');

const base = config.base.replace(/\/$/, '');
const dist = resolve('dist');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.csv': 'text/csv', '.woff2': 'font/woff2' };
const server = process.env.SITE_TEST_URL ? undefined : createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    if (!pathname.startsWith(base + '/')) throw new Error('Path outside base');
    const relative = pathname.slice(base.length + 1);
    const file = resolve(dist, relative.endsWith('/') || relative === '' ? relative + 'index.html' : relative);
    if (!file.startsWith(dist + sep)) throw new Error('Path outside dist');
    response.setHeader('Content-Type', types[extname(file)] ?? 'text/plain');
    response.end(await readFile(file));
  } catch {
    response.statusCode = 404;
    response.end('Not found');
  }
});
if (server) await new Promise((done, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', done);
});
const address = server?.address();
const origin = new URL(process.env.SITE_TEST_URL ?? `http://127.0.0.1:${address.port}${base}/`);
if (!origin.pathname.endsWith('/')) origin.pathname += '/';
const url = (route = '') => new URL(route, origin).href;
const screenshots = process.env.SCREENSHOT_DIR;
if (screenshots) await mkdir(screenshots, { recursive: true });
async function screenshot(page, file, options = {}) {
  if (!screenshots) return;
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(screenshots, basename(file)), animations: 'disabled', ...options });
}

let browser;
try {
  browser = await chromium.launch({ executablePath, headless: true });
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await desktop.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined });
    Object.defineProperty(navigator, 'doNotTrack', { value: '1' });
  });
  const page = await desktop.newPage();
  page.setDefaultTimeout(10000);
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && new URL(response.url()).origin === origin.origin) failures.push(`${response.status()} ${response.url()}`);
  });
  const cards = '[data-deal-card]:not([hidden])';
  const catalog = JSON.parse(await readFile('data/catalog.json', 'utf8'));
  const allDeals = JSON.parse(await readFile('data/deals.json', 'utf8')).filter(deal => deal.season === catalog.season);
  const testTime = new Date(catalog.snapshot);
  const copyableCoupons = allDeals.filter(deal => deal.code && allDeals.filter(row => row.code === deal.code).length === 1 &&
    (!deal.startsAt || Date.parse(deal.startsAt) <= +testTime) && (!deal.startsOn || deal.startsOn <= catalog.snapshot.slice(0, 10)) &&
    (!deal.endsAt || Date.parse(deal.endsAt) > +testTime) && (!deal.endsOn || deal.endsOn >= catalog.snapshot.slice(0, 10)));
  const couponDeal = copyableCoupons.find(deal => deal.endsAt || deal.endsOn) ?? copyableCoupons[0];
  assert.ok(couponDeal, 'Current catalog needs a coupon offer for the smoke path.');
  await page.clock.setFixedTime(testTime);
  await page.goto(url());
  assert.match(await page.locator('h1').innerText(), /Spend less\.\s*Build more\./);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Skip to content');
  await page.locator('h1').click();
  await screenshot(page, 'homepage-desktop.png');
  await screenshot(page, 'homepage-full.png', { fullPage: true });

  await page.getByRole('searchbox', { name: 'Search deals' }).fill(couponDeal.code);
  await page.getByRole('list', { name: 'Matching deals' }).getByRole('link', { name: couponDeal.name }).waitFor();
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.waitForURL(candidate => candidate.pathname.endsWith('/deals/') && candidate.searchParams.get('q') === couponDeal.code);
  await page.waitForFunction(id => {
    const visible = [...document.querySelectorAll('[data-deal-card]:not([hidden])')];
    return visible.length === 1 && visible[0].getAttribute('data-deal-card') === id;
  }, couponDeal.id);

  await page.getByRole('button', { name: 'Copy coupon ' + couponDeal.code }).click();
  await page.waitForFunction(() => document.querySelector('[data-toast]')?.textContent === 'Coupon copied.');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), couponDeal.code);

  const bookmark = page.locator(`[data-bookmark="${couponDeal.id}"]`);
  await bookmark.click();
  assert.equal(await bookmark.getAttribute('aria-pressed'), 'true');
  await page.goto(url('deals/?saved=1'));
  await page.waitForFunction(() => document.querySelector('[data-result-count]')?.textContent === '1 deal');
  assert.equal(await page.locator(cards).count(), 1);
  assert.equal(await bookmark.getAttribute('aria-pressed'), 'true');
  await page.locator('[data-share]').filter({ visible: true }).click();
  await page.waitForFunction(() => document.querySelector('[data-toast]')?.textContent === 'Deal link copied.');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), url(`deals/${couponDeal.id}/`));

  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.waitForFunction(count => document.querySelectorAll('[data-deal-card]:not([hidden])').length === count, allDeals.length);
  await page.getByLabel('Category', { exact: true }).selectOption(couponDeal.category);
  await page.getByLabel('Country', { exact: true }).selectOption('SG');
  await page.getByLabel('Minimum discount', { exact: true }).selectOption('25');
  await page.getByLabel('Sort by', { exact: true }).selectOption('discount');
  assert.equal(new URL(page.url()).searchParams.get('country'), 'SG');
  assert.equal(new URL(page.url()).searchParams.get('sort'), 'discount');
  const filtersUrl = page.url();
  await page.reload();
  assert.equal(await page.getByLabel('Country', { exact: true }).inputValue(), 'SG');
  assert.equal(page.url(), filtersUrl);

  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByLabel('Price', { exact: true }).selectOption('priced');
  const priced = allDeals.filter(deal => deal.price?.amountMinor > 0).length;
  await page.waitForFunction(count => document.querySelectorAll('[data-deal-card]:not([hidden])').length === count, priced);
  await page.getByLabel('Maximum listed price', { exact: true }).fill('30');
  const currency = await page.getByLabel('Price currency', { exact: true }).inputValue();
  const budgetCount = allDeals.filter(deal => deal.price?.currency === currency && deal.price.amountMinor > 0 && deal.price.amountMinor <= 3000).length;
  await page.waitForFunction(count => document.querySelectorAll('[data-deal-card]:not([hidden])').length === count, budgetCount);
  assert.equal(new URL(page.url()).searchParams.get('maxPrice'), '30');
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('no-matching-offer');
  await page.locator('[data-deal-empty]').waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await screenshot(page, 'deals-desktop.png', { fullPage: true });
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  const card = page.locator('[data-deal-card]:not([hidden])').first();
  const transitionProperties = await card.evaluate(element => [element, element.querySelector('h3 a')]
    .flatMap(node => getComputedStyle(node).transitionProperty.split(',').map(value => value.trim())));
  assert.ok(!transitionProperties.some(property => ['all', 'color', 'background-color'].includes(property)),
    'Deal text and background must switch together without low-contrast intermediate colors');
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');

  const expected = ['deals/', 'black-friday/', `black-friday/${catalog.season}/`, 'categories/', 'categories/ai/', 'categories/saas/', 'categories/developer-tools/',
    'categories/hosting-domains/', 'categories/lifetime-deals/', 'categories/free/', 'categories/gaming/', 'categories/education/',
    'countries/', 'countries/sg/', 'sources/', 'submit/', 'about/', 'open-data/', 'sitemap.xml', 'robots.txt',
    'data/deals.json', 'data/sources.csv', 'data/categories/developer-tools.json',
    'data/collection/validation.json', `data/archives/${catalog.season}/${catalog.snapshot.slice(0, 10)}.json`,
    `deals/${couponDeal.id}/`];
  for (const route of expected) assert.equal((await desktop.request.get(url(route))).status(), 200, route);

  await page.goto(url(`black-friday/${catalog.season}/`));
  assert.match(await page.getByRole('heading', { level: 1 }).innerText(), new RegExp(String(catalog.season)));
  const share = await page.getByRole('link', { name: 'Share on Bluesky' }).getAttribute('href');
  assert.match(new URL(share).searchParams.get('text'), new RegExp(`/black-friday/${catalog.season}/`));
  assert.match(await (await desktop.request.get(url('sitemap.xml'))).text(), new RegExp(`/black-friday/${catalog.season}/`));
  await page.goto(url('guides/student-software/'));
  assert.equal(await page.getByRole('heading', { name: 'Student software deals', exact: true }).count(), 1);
  assert.equal(await page.getByRole('navigation', { name: 'Breadcrumb' }).count(), 1);
  const schemaText = await page.locator('script[type="application/ld+json"]').textContent();
  assert.ok(JSON.parse(schemaText)['@graph'].some(entry => entry['@type'] === 'BreadcrumbList'));
  const siteMap = await (await desktop.request.get(url('sitemap.xml'))).text();
  assert.ok(!siteMap.includes('/deals/gitkraken-pro-2026/'));
  const guideMembership = JSON.parse(await readFile('data/offer-guides.json', 'utf8'));
  if (!guideMembership['christmas-software-2026'].length) assert.ok(!siteMap.includes('/guides/christmas-software-2026/'));
  await page.goto(url('submit/'));
  const forms = page.getByRole('navigation', { name: 'Contribution forms' });
  assert.deepEqual(await forms.getByRole('link').evaluateAll(links => links.map(link => new URL(link.href).searchParams.get('template'))),
    ['submission.yml', 'suggest-source.yml', 'report-expired.yml']);

  await page.goto(url('open-data/#catalog-updates'), { waitUntil: 'domcontentloaded' });
  const updates = page.getByRole('region', { name: 'Catalog updates' });
  assert.equal(await updates.locator('time').getAttribute('datetime'), catalog.snapshot);
  assert.equal(await updates.getByRole('img', { name: /workflow status/ }).count(), 3);
  assert.ok((await (await desktop.request.get(url('data/deals.csv'))).text()).split('\n')[0].includes('"statusAtSnapshot"'));
  await page.goto(url('sources/?market=DE&category=ecommerce'));
  assert.equal(await page.getByLabel('Market', { exact: true }).inputValue(), 'DE');
  assert.equal(await page.getByLabel('Source category').inputValue(), 'ecommerce');
  await page.getByLabel('Reviewed only').check();
  await page.getByLabel('Market', { exact: true }).selectOption('DE');
  await page.getByRole('searchbox', { name: 'Search sources' }).fill('mydealz');
  await page.waitForFunction(() => document.querySelector('[data-source-count]')?.textContent === '1 source');
  if (couponDeal.endsAt || couponDeal.endsOn) {
    const deadline = couponDeal.endsAt ? Date.parse(couponDeal.endsAt) : Date.parse(couponDeal.endsOn) + 86_400_000;
    await page.clock.setFixedTime(new Date(deadline));
    await page.goto(url(`deals/${couponDeal.id}/`));
    await page.locator('[data-deal-status][data-state="Ended"]').waitFor({ state: 'visible' });
    assert.equal(await page.getByRole('button', { name: `Copy coupon ${couponDeal.code}` }).count(), 0);
    assert.equal(await page.getByRole('link', { name: 'View merchant page' }).count(), 1);
  }
  assert.deepEqual(failures, []);

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 1, hasTouch: true });
  await mobile.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { value: '1' }));
  await mobile.goto(url());
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth), 390);
  await screenshot(mobile, 'homepage-mobile.png');
  await screenshot(mobile, 'homepage-mobile-full.png', { fullPage: true });
  await mobile.getByLabel('Open navigation').click();
  await mobile.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Countries' }).click();
  await mobile.waitForURL('**/countries/');
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth), 390);
  await mobile.setViewportSize({ width: 320, height: 720 });
  for (const route of ['', 'deals/', 'sources/', 'submit/']) {
    await mobile.goto(url(route));
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth), 320, route || 'homepage');
  }
  if (process.env.MEASUREMENT_SMOKE === '1' && server) {
    const { checkMeasurement } = await import('./check-measurement.mjs');
    await checkMeasurement(browser, url, testTime, couponDeal);
  }
  console.log('Browser smoke checks passed: navigation, keyboard, search, filters, URL restore, clipboard, share, bookmarks, theme, sources, downloads, and mobile layout.');
} finally {
  await browser?.close();
  server?.close();
}
