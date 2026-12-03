import assert from 'node:assert/strict';
import test from 'node:test';
import { attribution, confirmedSignup, measurementPayload, plausibleDomain, publicEndpoint, safeSearch, verificationToken } from '../src/lib/measurement.ts';

test('only approved searches and campaign values leave the browser', () => {
  assert.equal(safeSearch('  AI   tools '), 'ai tools');
  for (const value of ['ai tools jane@example.invalid', 'John Doe', 'phone 5551234567', 'SaaS 2027']) {
    assert.equal(safeSearch(value), undefined);
  }
  const page = new URL('https://example.invalid/BlackFridayDeals/deals/?q=private&utm_source=github&utm_campaign=person&uid=private');
  const context = attribution(page, 'https://personal.example.invalid/private?id=123');
  assert.deepEqual(context, { utm_source: 'github', referral: 'other' });
  assert.deepEqual(attribution(page, 'https://www.google.com/search?q=private'), { utm_source: 'github', referral: 'google' });
  assert.deepEqual(measurementPayload('page_view', page, context, {}), {
    event: 'page_view', path: '/BlackFridayDeals/deals/', properties: context,
  });
  const plausible = measurementPayload('page_view', page, context, {}, 'example.invalid');
  assert.equal(plausible.name, 'pageview');
  assert.equal(plausible.url, 'https://example.invalid/BlackFridayDeals/deals/?utm_source=github');
});

test('configuration requires a clean HTTPS endpoint and valid public verification values', () => {
  assert.equal(publicEndpoint('https://analytics.invalid/events'), 'https://analytics.invalid/events');
  for (const value of ['javascript:alert(1)', 'http://example.invalid', 'https://u:p@example.invalid', 'https://example.invalid/?token=private']) {
    assert.equal(publicEndpoint(value), '');
  }
  assert.equal(verificationToken('Test_site-verification'), 'Test_site-verification');
  assert.equal(verificationToken('"><script>'), '');
  assert.equal(plausibleDomain('example.invalid'), 'example.invalid');
  assert.equal(plausibleDomain('https://example.invalid/private'), '');
});

test('newsletter conversions require explicit confirmation', () => {
  assert.equal(confirmedSignup({ status: 'confirmed' }), true);
  for (const status of ['pending', 'already-subscribed', 'error', true]) assert.equal(confirmedSignup({ status }), false);
  assert.equal(confirmedSignup(null), false);
});
