import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import Ajv2020 from 'ajv/dist/2020.js';

const root = new URL('../', import.meta.url);
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const events = ['black-friday', 'cyber-monday', 'seasonal', 'evergreen'];
const kinds = ['merchant', 'indie', 'aggregator', 'coupon', 'github', 'reddit', 'newsletter'];
const channels = ['web', 'feed', 'api', 'newsletter'];
const text = value => typeof value === 'string' && value.trim().length > 0;
const has = (object, key) => Object.hasOwn(object, key);

function iso(value) {
  if (!text(value) || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}Z)?$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(+date) && date.toISOString().replace('.000Z', 'Z').startsWith(value);
}

function https(value) {
  if (!text(value) || /[\s<>]/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && url.hostname.includes('.');
  } catch {
    return false;
  }
}

function normalizeUrl(value) {
  const url = new URL(value);
  url.hostname = url.hostname.replace(/^www\./, '');
  url.hash = '';
  url.searchParams.sort();
  return url.href.replace(/\/(?=\?|$)/, '').replace(/\/$/, '');
}

function validateSeed(seed, sources) {
  const sourceIds = new Set(sources.map(source => source.id));
  const errors = [];
  for (const [index, entry] of seed.entries()) {
    const mapped = entry.disposition === 'registered' && sourceIds.has(entry.id);
    const held = entry.disposition === 'legacy-unconfirmed' && !has(entry, 'id');
    if (entry.num !== index + 1 || !text(entry.name) || !https(entry.url) ||
        !['P0', 'P1', 'P2'].includes(entry.priority) || !(mapped || held)) {
      errors.push(`Invalid seed crosswalk entry at row ${index + 1}`);
    }
  }
  return errors;
}

function keys(values, allowed) {
  return Array.isArray(values) && values.length > 0 && new Set(values).size === values.length &&
    values.every(value => typeof value === 'string' && allowed.includes(value));
}

export function validate(config, sources, deals) {
  const errors = [];
  const require = (condition, message) => { if (!condition) errors.push(message); };
  require(Number.isInteger(config.season) && config.season >= 2000 && config.season <= 9999, 'Invalid catalog season');
  require(iso(config.snapshot) && config.snapshot.includes('T'), 'Invalid catalog snapshot');
  require(Object.keys(config.categories).every(key => slug.test(key)), 'Invalid category key');
  require(has(config.markets, 'GLOBAL'), 'Missing GLOBAL market');
  const categoryKeys = Object.keys(config.categories);
  const marketKeys = Object.keys(config.markets);
  const byId = new Map();
  const urls = new Set();

  for (const source of sources) {
    const { id, name, publisher, kind, categories, markets, url, reviewedOn } = source;
    require(text(id) && slug.test(id) && !byId.has(id), `Invalid or duplicate source ID: ${id}`);
    byId.set(id, source);
    require(text(name) && text(publisher) && slug.test(publisher) && kinds.includes(kind), `${id}: invalid source metadata`);
    require(keys(categories, categoryKeys) && keys(markets, marketKeys), `${id}: invalid categories or markets`);
    require(reviewedOn === null || (iso(reviewedOn) && reviewedOn.length === 10 && reviewedOn <= config.snapshot.slice(0, 10)), `${id}: invalid source review date`);
    require(https(url), `${id}: expected a public HTTPS source URL`);
    if (https(url)) {
      const normalized = normalizeUrl(url);
      require(!urls.has(normalized), `${id}: duplicate source URL`);
      urls.add(normalized);
    }
    require(Array.isArray(source.channels) &&
      source.channels.some(channel => channel?.type === 'web' && channel.url === url) &&
      source.channels.every(channel => channel && channels.includes(channel.type) && https(channel.url)),
    `${id}: invalid discovery channels`);
  }

  const dealIds = new Set();
  for (const deal of deals) {
    const { id, source, name, category, markets, season, event, offer, terms, url, verifiedOn, price } = deal;
    const publisher = byId.get(source);
    require(text(id) && slug.test(id) && !dealIds.has(id), `Invalid or duplicate deal ID: ${id}`);
    dealIds.add(id);
    require(publisher?.reviewedOn && ['merchant', 'indie'].includes(publisher.kind), `${id}: a reviewed merchant or developer source is required`);
    require(text(name) && text(offer) && text(terms) && (!has(deal, 'code') || text(deal.code)), `${id}: invalid deal terms`);
    require(text(category) && publisher?.categories?.includes(category) && keys(markets, marketKeys) &&
      (publisher?.markets?.includes('GLOBAL') || markets.every(market => publisher?.markets?.includes(market))), `${id}: deal category or markets do not match source`);
    require(Number.isInteger(season) && season >= 2000 && season <= config.season && events.includes(event), `${id}: invalid deal season or event`);
    require(https(url) && (!https(publisher?.url) || new URL(url).hostname === new URL(publisher.url).hostname), `${id}: deal evidence must use the registered source host`);
    if (deal.provenance !== undefined) {
      require(deal.provenance && ['manual', 'api', 'rss', 'html'].includes(deal.provenance.method) &&
        https(deal.provenance.evidenceUrl) && https(publisher?.url) &&
        new URL(deal.provenance.evidenceUrl).origin === new URL(publisher.url).origin, `${id}: invalid provenance`);
    }
    require(iso(verifiedOn) && verifiedOn.length === 10 && verifiedOn <= config.snapshot.slice(0, 10), `${id}: invalid deal verification date`);
    for (const prefix of ['starts', 'ends']) {
      const day = deal[prefix + 'On'];
      const instant = deal[prefix + 'At'];
      require((day === undefined || (iso(day) && day.length === 10)) &&
        (instant === undefined || (iso(instant) && instant.includes('T'))) &&
        !(day !== undefined && instant !== undefined), `${id}: invalid ${prefix} date`);
    }
    const start = deal.startsAt ?? deal.startsOn;
    const end = deal.endsAt ?? deal.endsOn;
    require(!iso(start) || !iso(end) || start <= (end.length === 10 ? end + 'T23:59:59Z' : end), `${id}: end precedes start`);
    if (price !== undefined) {
      require(price && typeof price.currency === 'string' && /^[A-Z]{3}$/.test(price.currency) &&
        Number.isSafeInteger(price.amountMinor) && price.amountMinor >= 0 &&
        ['once', 'month', 'year'].includes(price.period) &&
        (price.renewalMinor === undefined || (Number.isSafeInteger(price.renewalMinor) && price.renewalMinor >= 0)),
      `${id}: invalid price`);
    }
  }
  return errors;
}

export function status(deal, asOf) {
  const day = asOf.slice(0, 10);
  const timestamp = Date.parse(asOf);
  if ((deal.endsAt && timestamp >= Date.parse(deal.endsAt)) || (deal.endsOn && day > deal.endsOn)) return 'Ended';
  if ((deal.startsAt && timestamp < Date.parse(deal.startsAt)) || (deal.startsOn && day < deal.startsOn)) return 'Upcoming';
  if (day < deal.verifiedOn) return 'Unverified at this date';
  if (!deal.endsOn && !deal.endsAt) return 'End date unconfirmed';
  return 'Within published window';
}

const md = value => String(value).replace(/[\r\n]+/g, ' ').replace(/[\\`*_[\]<>|~]/g, '\\$&');
const link = (name, url) => `[${md(name)}](<${url}>)`;
const sorted = rows => [...rows].sort((a, b) => a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id, 'en'));
const generated = '<!-- Generated by npm run build:catalog. Edit the JSON files in data/. -->';
const workflows = 'https://github.com/vidhyav656/BlackFridayDeals/actions/workflows/';
const workflowBadges = [['Catalog checks', 'catalog.yml'], ['Deal collection', 'collect.yml'], ['GitHub Pages', 'pages.yml']]
  .map(([title, file]) => `[![${title}](${workflows}${file}/badge.svg?branch=main)](${workflows}${file})`).join(' ');
const table = (labels, rows) => rows.length
  ? [`| ${labels.join(' | ')} |`, `| ${labels.map(() => '---').join(' | ')} |`, ...rows.map(row => `| ${row.join(' | ')} |`)].join('\n')
  : 'No entries.';

function csv(headers, rows) {
  const encode = value => {
    const cell = String(value ?? '');
    const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(cell) ? "'" + cell : cell;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return [headers, ...rows].map(row => row.map(encode).join(',')).join('\n') + '\n';
}

function dealTable(deals, asOf, config) {
  return table(['Product', 'Category', 'Markets', 'Offer', 'Terms', 'Ends', 'Status', 'Checked'], sorted(deals).map(deal => [
    link(deal.name, deal.url), md(config.categories[deal.category]), deal.markets.join(', '),
    md(deal.offer), [deal.code && `Code ${deal.code}.`, deal.terms].filter(Boolean).map(md).join(' '),
    deal.endsAt ?? deal.endsOn ?? 'Unconfirmed', status(deal, asOf), deal.verifiedOn
  ]));
}

function render(config, sources, deals) {
  const { season, snapshot, markets, categories } = config;
  const years = [...new Set([season, ...deals.map(deal => deal.season)])].sort((a, b) => b - a);
  const reviewed = sources.filter(source => source.reviewedOn).length;
  const publisherCount = new Set(sources.map(source => source.publisher)).size;
  const currentDeals = deals.filter(deal => deal.season === season && status(deal, snapshot) === 'Within published window');
  const readme = `${generated}

# Awesome Black Friday & Cyber Monday Deals

${workflowBadges}

A community-maintained directory of Black Friday, Cyber Monday and seasonal deals. Browse merchant offers with terms and evidence, or discover local deal communities and software sale sources.

[Browse the ${season} season](seasons/${season}.md) · [Browse sources by market](SOURCES.md) · [Submit a deal or source](CONTRIBUTING.md) · [Download JSON and CSV](data/README.md)

## ${season} offers within their published windows

Last successful catalog update at **${snapshot}**. [Collection run history](${workflows}collect.yml) includes checks that found no catalog changes.

Check the merchant page before buying. Global discovery covers broadly relevant listings whose checkout eligibility can vary by country.

${dealTable(currentDeals, snapshot, config)}

## Source directory

${sources.length} entries across ${publisherCount} publisher groups and ${Object.keys(markets).length - 1} named markets and regions. ${reviewed} entries have reviewed evidence. The rest are leads for research and contributions.

${Object.entries(markets).map(([key, label]) => `[${label}](SOURCES.md#${key.toLowerCase()})`).join(' · ')}

## Seasons

${years.map(year => `- [${year} offers and evidence](seasons/${year}.md)`).join('\n')}

## Reuse and contribute

Browse the [source and offer data](data/) offline after installing the Node.js dependencies.

\`\`\`sh
npm ci
npm run deals -- --market US --category developer-tools
npm run sources -- --market IN --reviewed
npm run check
\`\`\`

See [contribution guidelines](CONTRIBUTING.md), the [collection system](docs/collection.md), [deployment setup](docs/deployment.md), the [source validation report](data/collection/README.md), and the [implementation roadmap](docs/roadmap.md).
`;
  const sourceSections = Object.entries(markets).map(([market, label]) => {
    const rows = sorted(sources.filter(source => source.markets.includes(market))).map(source => [
      link(source.name, source.url), md(source.kind), source.categories.map(key => md(categories[key])).join(', '),
      source.reviewedOn ?? 'Lead', source.collection ? md(source.collection.method) : 'Pending',
      source.channels.filter(channel => channel.type !== 'web').map(channel => link(channel.type, channel.url)).join(', ') || '—'
    ]);
    return `<a name="${market.toLowerCase()}"></a>\n\n## ${label}\n\n${table(['Source', 'Type', 'Categories', 'Reviewed', 'Collection', 'Other channels'], rows)}`;
  });
  return new Map([
    ['README.md', readme],
    ['SOURCES.md', `${generated}\n\n# Deal sources by market\n\nReviewed dates record editorial evidence. The [source validation report](data/collection/README.md) records survey results and the [registry](data/sources.json) records terms, robots policies and reuse decisions.\n\n${sourceSections.join('\n\n')}\n`],
    ['data/sources.csv', csv(['id', 'name', 'publisher', 'kind', 'categories', 'markets', 'url', 'reviewedOn', 'channels'],
      sorted(sources).map(source => [source.id, source.name, source.publisher, source.kind, source.categories.join('|'),
        source.markets.join('|'), source.url, source.reviewedOn, JSON.stringify(source.channels)]))],
    ['data/deals.csv', csv(['id', 'source', 'name', 'category', 'markets', 'season', 'event', 'offer', 'code', 'terms',
      'startsOn', 'startsAt', 'endsOn', 'endsAt', 'verifiedOn', 'currency', 'amountMinor', 'period', 'renewalMinor', 'url',
      'discountPercent', 'discountKind', 'originalMinor', 'collectionMethod', 'evidenceUrl', 'statusAtSnapshot'],
      sorted(deals).map(deal => [deal.id, deal.source, deal.name, deal.category, deal.markets.join('|'), deal.season,
        deal.event, deal.offer, deal.code, deal.terms, deal.startsOn, deal.startsAt, deal.endsOn, deal.endsAt,
        deal.verifiedOn, deal.price?.currency, deal.price?.amountMinor, deal.price?.period, deal.price?.renewalMinor, deal.url,
        deal.discountPercent, deal.discountKind, deal.price?.originalMinor, deal.provenance?.method, deal.provenance?.evidenceUrl,
        status(deal, snapshot)]))],
    ...years.map(year => [`seasons/${year}.md`, `${generated}\n\n# Black Friday & Cyber Monday deals ${year}\n\n[All seasons](../README.md#seasons) · [Source directory](../SOURCES.md)\n\nStatus as of ${snapshot} in UTC. Date-only endings are shown through the listed date. Confirm local deadlines with the merchant.\n\n${dealTable(deals.filter(deal => deal.season === year), snapshot, config)}\n`])
  ]);
}

async function readJson(path) {
  return JSON.parse(await readFile(new URL(path, root), 'utf8'));
}

async function schemaErrors(sources, deals) {
  const validator = new Ajv2020({ allErrors: true, ownProperties: true });
  validator.addFormat('uri', https);
  validator.addFormat('date', value => iso(value) && value.length === 10);
  validator.addFormat('date-time', value => iso(value) && value.includes('T'));
  const errors = [];
  for (const [kind, rows] of [['source', sources], ['deal', deals]]) {
    if (!Array.isArray(rows)) {
      errors.push(`The ${kind} dataset must be an array`);
      continue;
    }
    const check = validator.compile(await readJson(`data/schemas/${kind}.schema.json`));
    for (const [index, row] of rows.entries()) {
      if (!check(row)) errors.push(`${kind} row ${index + 1}: ${validator.errorsText(check.errors)}`);
    }
  }
  return errors;
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { market: { type: 'string' }, category: { type: 'string' }, season: { type: 'string' },
      'as-of': { type: 'string' }, reviewed: { type: 'boolean' }, active: { type: 'boolean' } }
  });
  const [command] = positionals;
  const allowed = { validate: [], check: [], build: [],
    deals: ['market', 'category', 'season', 'as-of', 'active'], sources: ['market', 'category', 'reviewed'] };
  if (positionals.length !== 1 || !has(allowed, command) || Object.keys(values).some(key => !allowed[command].includes(key))) {
    throw new Error('Usage: catalog.mjs validate|build|check|deals|sources');
  }
  const [config, sources, deals, seed] = await Promise.all(['catalog', 'sources', 'deals', 'seed-crosswalk'].map(name => readJson(`data/${name}.json`)));
  const invalid = await schemaErrors(sources, deals);
  if (invalid.length) throw new Error(invalid.join('\n'));
  const errors = [...validate(config, sources, deals), ...validateSeed(seed, sources)];
  if (errors.length) throw new Error(errors.join('\n'));
  if (command === 'validate') {
    console.log(`Validated ${sources.length} sources and ${deals.length} deals.`);
    return;
  }
  if (command === 'sources' || command === 'deals') {
    const { market, category, season, reviewed, active, 'as-of': requestedAsOf } = values;
    if (market !== undefined && !has(config.markets, market)) throw new Error(`Unknown market: ${market}`);
    if (category !== undefined && !has(config.categories, category)) throw new Error(`Unknown category: ${category}`);
    if (season !== undefined && !/^\d{4}$/.test(season)) throw new Error('Expected a four-digit season');
    if (requestedAsOf !== undefined && !iso(requestedAsOf)) throw new Error('Expected an ISO date or UTC timestamp');
    const asOf = requestedAsOf?.length === 10 ? requestedAsOf + 'T00:00:00Z' : requestedAsOf ?? new Date().toISOString();
    const entries = command === 'sources'
      ? sources.filter(source => (!reviewed || source.reviewedOn) && (!category || source.categories.includes(category)))
      : deals.filter(deal => deal.season === (season === undefined ? config.season : Number(season)) &&
          (!category || deal.category === category) && (!active || status(deal, asOf) === 'Within published window'))
        .map(deal => ({ ...deal, status: status(deal, asOf) }));
    console.log(JSON.stringify(sorted(entries.filter(entry => !market || entry.markets.includes(market) ||
      command === 'deals' && entry.markets.includes('GLOBAL'))), null, 2));
    return;
  }
  for (const [path, content] of render(config, sources, deals)) {
    const url = new URL(path, root);
    if (command === 'build') {
      await mkdir(dirname(fileURLToPath(url)), { recursive: true });
      await writeFile(url, content);
    } else {
      const actual = await readFile(url, 'utf8').catch(error => {
        if (error.code !== 'ENOENT') throw error;
        return '';
      });
      if (actual.replace(/\r\n/g, '\n') !== content) throw new Error(`${path} is out of date. Run npm run build:catalog.`);
    }
  }
  console.log(command === 'build' ? 'Built catalog pages.' : 'Catalog pages match the data.');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
