import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { deepEqual, equal, match } from 'node:assert/strict';
import { status, validate } from '../scripts/catalog.mjs';

const [config, sources, deals, seed] = await Promise.all(
  ['catalog', 'sources', 'deals', 'seed-crosswalk'].map(async name =>
    JSON.parse(await readFile(new URL(`../data/${name}.json`, import.meta.url), 'utf8')))
);

test('the registry reconciles all 140 supplied candidates', () => {
  deepEqual(seed.map(entry => entry.num), Array.from({ length: 140 }, (_, index) => index + 1));
  equal(new Set(seed.filter(entry => entry.id).map(entry => entry.id)).size, 139);
  deepEqual(validate(config, sources, deals), []);
});

test('precise deadlines are exclusive, including timestamps with milliseconds', () => {
  const deal = deals.find(entry => entry.id === 'epic-games-black-friday-2026');
  equal(status(deal, '2026-11-16T23:59:59Z'), 'Upcoming');
  equal(status(deal, '2026-11-19T00:00:00Z'), 'Unverified at this date');
  equal(status(deal, '2026-12-01T14:59:59Z'), 'Within published window');
  equal(status(deal, '2026-12-01T15:00:00.000Z'), 'Ended');
});

test('date-only deadlines include the end date and unknown dates stay unconfirmed', () => {
  const jetbrains = deals.find(entry => entry.source === 'jetbrains');
  const proton = deals.find(entry => entry.source === 'proton');
  equal(status(jetbrains, '2026-12-02T23:59:59Z'), 'Within published window');
  equal(status(jetbrains, '2026-12-03T00:00:00Z'), 'Ended');
  equal(status(proton, proton.verifiedOn + 'T10:00:00Z'), 'End date unconfirmed');
});

test('unreviewed sources, foreign evidence hosts and invalid dates are rejected', () => {
  const [deal] = deals;
  const invalid = { ...deal, source: 'adobe', url: 'https://example.com/offer', endsOn: '2026-02-30' };
  const result = validate(config, sources, [invalid]).join('\n');
  match(result, /reviewed merchant/);
  match(result, /registered source host/);
  match(result, /invalid ends date/);
});

test('catalog validation rejects duplicate offers, inconsistent prices, and non-public evidence URLs', () => {
  const [offer] = deals;
  const duplicate = { ...offer, id: 'duplicate-qa', url: offer.url + '?utm_source=duplicate' };
  match(validate(config, sources, [offer, duplicate]).join('\n'), /duplicate offer/);
  const price = { currency: 'USD', amountMinor: 900, originalMinor: 800, period: 'once' };
  match(validate(config, sources, [{ ...offer, price }]).join('\n'), /invalid price/);
  match(validate(config, sources, [{ ...offer, url: 'https://router.local/sale' }]).join('\n'), /registered source host/);
});
