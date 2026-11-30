import { deepEqual, equal } from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { availability, currentOfferAction, defaultFilters, expiry, isExpiring, isFree, isLifetime, readFilters, selectDeals, serializeDealData, writeFilters } from '../src/lib/deals.ts';

function json(name) {
  return JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
}
const config = json('catalog');
const sources = new Map(json('sources').map(source => [source.id, source.name]));
const baseline = new Set(['amazon-singapore-black-friday-2026', 'epic-games-black-friday-2026',
  'expedia-uae-hotels-2026', 'gitkraken-pro-2026', 'jetbrains-individual-2026', 'porkbun-domains-2026',
  'proton-mail-plus-2026', 'proton-unlimited-2026']);
const deals = json('deals').filter(deal => baseline.has(deal.id)).map(deal => ({
  ...deal, sourceName: sources.get(deal.source), categoryName: config.categories[deal.category],
  marketNames: deal.markets.map(market => config.markets[market]),
}));
const ids = rows => rows.map(deal => deal.id);
const now = Date.parse('2026-11-30T10:00:00Z');

test('search intersects normalized text, categories, markets and verified discount values', () => {
  const options = { ...defaultFilters, q: 'jetbrains bf2026', category: 'developer-tools', country: 'SG', discount: 25 };
  deepEqual(ids(selectDeals(deals, options)), ['jetbrains-individual-2026']);
  deepEqual(ids(selectDeals(deals, { ...options, discount: 50 })), []);
  deepEqual(ids(selectDeals(deals, { ...defaultFilters, q: 'Amazon Singapore', country: 'AE' })), []);
  equal(selectDeals(deals, { ...defaultFilters, discount: 50, sort: 'discount' })[0].id, 'gitkraken-pro-2026');
});

test('price filters and bookmarks do not infer missing monetary values', () => {
  equal(selectDeals(deals, { ...defaultFilters, price: 'priced' }).length, 2);
  deepEqual(ids(selectDeals(deals, { ...defaultFilters, maxPrice: 30, currency: 'USD' })), ['proton-mail-plus-2026']);
  equal(selectDeals(deals, { ...defaultFilters, maxPrice: 30, currency: 'EUR' }).length, 0);
  equal(selectDeals(deals, { ...defaultFilters, price: 'free' }).length, 0);
  equal(selectDeals(deals, { ...defaultFilters, price: 'lifetime' }).length, 0);
  equal(isFree({ category: 'software-productivity', price: { amountMinor: 0 } }), true);
  equal(isLifetime({ category: 'saas', pricingType: 'lifetime' }), true);
  deepEqual(ids(selectDeals(deals, { ...defaultFilters, saved: true }, new Set(['porkbun-domains-2026']))), ['porkbun-domains-2026']);
});

test('filter query round-trips and rejects unsupported values', () => {
  const filters = { ...defaultFilters, q: 'pro email', country: 'GB', price: 'priced', maxPrice: 30,
    currency: 'USD', discount: 50, sort: 'expiry', saved: true };
  deepEqual(readFilters(writeFilters(filters)), filters);
  deepEqual(readFilters(new URLSearchParams('sort=bogus&discount=11&price=other')), defaultFilters);
});

test('expiry sorts scheduled deadlines before expired and unknown deadlines', () => {
  const results = selectDeals(deals, { ...defaultFilters, sort: 'expiry' }, new Set(), now);
  equal(results[0].id, 'amazon-singapore-black-friday-2026');
  equal(isExpiring(results[0], now), true);
  equal(availability(results[0], expiry(results[0])), 'Ended');
  equal(availability({ endsOn: '2026-11-30' }, Date.parse('2026-11-30T23:59:59Z')), 'Within published window');
  equal(availability({ endsOn: '2026-11-30' }, Date.parse('2026-12-01T00:00:00Z')), 'Ended');
});

test('expired or upcoming offers cannot be presented as redeemable coupons', () => {
  equal(currentOfferAction(availability({ endsAt: '2026-11-30T10:00:00Z' }, now)), false);
  equal(currentOfferAction(availability({ startsOn: '2026-12-01' }, now)), false);
  equal(currentOfferAction(availability({}, now)), true);
});

test('merchant text cannot terminate the JSON script that powers search', () => {
  const candidate = [{ ...deals[0], name: 'Literal </script> in a product name' }];
  const serialized = serializeDealData(candidate);
  equal(serialized.includes('<'), false);
  deepEqual(JSON.parse(serialized), candidate);
});
