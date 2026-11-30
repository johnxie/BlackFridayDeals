import { access, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as config from '../site.config.mjs';

const directory = fileURLToPath(new URL('../dist/', import.meta.url));
const base = config.base.replace(/\/$/, '');
const site = new URL(config.site);
const files = await readdir(directory, { recursive: true, withFileTypes: true });
const html = files.filter(file => file.isFile() && file.name.endsWith('.html'));
const missing = new Set();
const checked = new Set();
for (const file of html) {
  const body = await readFile(join(file.parentPath, file.name), 'utf8');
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
for (const file of ['index.html', '404.html', 'robots.txt', 'sitemap.xml', 'data/deals.json', 'data/sources.json', 'social.png']) {
  await access(join(directory, file)).catch(() => missing.add(file));
}
if (missing.size) throw new Error('Broken local paths or metadata:\n' + [...missing].join('\n'));
console.log(`Checked ${html.length} HTML pages and ${checked.size} unique internal paths.`);
