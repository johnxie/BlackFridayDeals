import { access, readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as config from '../site.config.mjs';

const directory = fileURLToPath(new URL('../dist/', import.meta.url));
const base = config.base.replace(/\/$/, '');
const site = new URL(config.site);
const files = await readdir(directory, { recursive: true, withFileTypes: true });
const html = files.filter(file => file.isFile() && file.name.endsWith('.html'));
const missing = new Set();
const checked = new Set();
const indexable = new Set();
const titles = new Set();
for (const file of html) {
  const body = await readFile(join(file.parentPath, file.name), 'utf8');
  const route = relative(directory, join(file.parentPath, file.name)).replaceAll('\\', '/').replace(/(^|\/)index\.html$/, '$1');
  const address = new URL(base + '/' + route, site).href;
  const canonical = body.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  const title = body.match(/<title>([^<]+)<\/title>/)?.[1];
  if (!title || !/<meta name="description" content="[^"]+"/.test(body) ||
      canonical !== address || !body.includes('property="og:url" content="' + address + '"') ||
      [...body.matchAll(/<h1(?:\s|>)/g)].length !== 1) {
    missing.add(address + ': missing or inconsistent SEO metadata or heading');
  }
  if (!/<meta name="robots" content="[^"]*\bnoindex\b/.test(body)) {
    indexable.add(address);
    if (title && titles.has(title)) missing.add(address + ': duplicate indexable title');
    titles.add(title);
  }
  for (const match of body.matchAll(/<script type="application\/ld\+json"[^>]*>([^<]+)<\/script>/g)) {
    try { JSON.parse(match[1]); } catch { missing.add(address + ': invalid JSON-LD'); }
  }
  if (!/<title>[^<]+<\/title>/.test(body) || !body.includes('rel="canonical"') || !body.includes('property="og:title"')) {
    missing.add(`${file.name}: missing page metadata`);
  }
  const links = body.matchAll(/\b(?:href|src|action|content)="([^"]+)"/g);
  for (const [, value] of links) {
    if ((!value.startsWith('/') || value.startsWith('//')) && !value.startsWith(site.origin + '/')) continue;
    const target = new URL(value.replaceAll('&amp;', '&'), site).pathname;
    if (!target.startsWith(base + '/')) {
      missing.add(`${file.name}: ${target} is outside the Pages base ${base}/`);
      continue;
    }
    if (target.endsWith('/404/')) continue;
    const relative = decodeURIComponent(target.slice(base.length + 1));
    const destination = relative.endsWith('/') || relative === '' ? relative + 'index.html' : relative;
    if (checked.has(destination)) continue;
    checked.add(destination);
    await access(join(directory, destination)).catch(() => missing.add(target));
  }
}
const sitemap = await readFile(join(directory, 'sitemap.xml'), 'utf8');
const sitemapUrls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]);
if (!sitemapUrls.length || new Set(sitemapUrls).size !== sitemapUrls.length) missing.add('Sitemap is empty or has duplicate URLs');
for (const url of sitemapUrls) {
  if (!indexable.delete(url)) missing.add(url + ': sitemap includes a non-indexable or missing page');
}
for (const url of indexable) missing.add(url + ': indexable page missing from sitemap');
const robots = await readFile(join(directory, 'robots.txt'), 'utf8');
if (!robots.includes('Sitemap: ' + new URL(base + '/sitemap.xml', site).href)) missing.add('Robots sitemap URL mismatch');
for (const file of ['index.html', '404.html', 'robots.txt', 'sitemap.xml', 'data/deals.json', 'data/sources.json', 'social.png']) {
  await access(join(directory, file)).catch(() => missing.add(file));
}
if (missing.size) throw new Error('Broken local paths or metadata:\n' + [...missing].join('\n'));
console.log('Validated ' + sitemapUrls.length + ' sitemap URLs and their indexability.');
console.log(`Checked ${html.length} HTML pages and ${checked.size} unique internal paths.`);
