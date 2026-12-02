import assert from 'node:assert/strict';

const analytics = 'https://analytics.invalid/events';
const signup = 'https://newsletter.invalid/signup';
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'POST, OPTIONS' };

export async function checkMeasurement(browser, url, date, coupon) {
  const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const events = [];
  const states = ['pending', 'already-subscribed', 'confirmed'];
  await context.route(analytics, route => {
    const request = route.request();
    assert.equal(request.headers().referer, undefined);
    events.push(request.postDataJSON());
    return route.fulfill({ status: 204, headers: cors });
  });
  await context.route(signup, route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    assert.equal(route.request().postDataJSON().email, 'qa@example.invalid');
    return route.fulfill({ status: 200, headers: cors, json: { status: states.shift() } });
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(date);
  const pageView = page.waitForResponse(analytics);
  await page.goto(url('?utm_source=github&utm_campaign=private-person'));
  await pageView;
  assert.deepEqual(events[0].properties, { utm_source: 'github' });
  assert.equal(await page.locator('meta[name="google-site-verification"]').getAttribute('content'), 'Local-Google-test');
  assert.equal(await page.locator('meta[name="msvalidate.01"]').getAttribute('content'), 'Local-Bing-test');

  await page.evaluate(() => document.addEventListener('click', event => {
    if (event.target.closest('a')) event.preventDefault();
  }));
  await page.locator('[data-track-category="ai"]').first().click();
  const starred = page.waitForResponse(response => response.url() === analytics &&
    response.request().postDataJSON().event === 'github_outbound_click');
  await page.getByRole('link', { name: 'Star on GitHub' }).click();
  await starred;
  await page.locator('.submit-top').click();
  assert.equal(events.find(event => event.event === 'github_outbound_click').properties.placement, 'home');

  for (const message of ['Check your inbox', 'already subscribed', 'You’re subscribed']) {
    await page.getByLabel('Email address').fill('qa@example.invalid');
    await page.getByRole('button', { name: 'Subscribe' }).click();
    await page.getByRole('status').filter({ hasText: message }).waitFor();
    if (message !== 'You’re subscribed') assert.equal(events.some(event => event.event === 'newsletter_signup_confirmed'), false);
  }

  await page.goto(url('deals/?q=qa%40example.invalid'));
  assert.equal(await page.locator('meta[name="google-site-verification"]').count(), 0);
  const search = page.getByRole('searchbox', { name: 'Search deals' });
  await search.fill('AI tools');
  await search.press('Tab');
  await search.fill('');
  await page.evaluate(() => document.addEventListener('click', event => {
    if (event.target.closest('a')) event.preventDefault();
  }));
  const card = page.locator(`[data-deal-card="${coupon.id}"]`);
  await card.getByRole('button', { name: `Copy coupon ${coupon.code}` }).click();
  const merchant = page.waitForResponse(response => response.url() === analytics &&
    response.request().postDataJSON().event === 'deal_click');
  await card.getByRole('link', { name: 'Visit deal' }).click();
  await merchant;
  const names = new Set(events.map(event => event.event));
  for (const event of ['page_view', 'search_query', 'category_click', 'deal_click', 'coupon_copy_click',
    'github_outbound_click', 'submit_deal_click', 'newsletter_signup_confirmed']) assert.ok(names.has(event), event);
  assert.deepEqual(events.filter(event => event.event === 'search_query').map(event => event.properties.term), ['ai tools']);
  assert.ok(events.every(event => !JSON.stringify(event).includes('qa@example') && !JSON.stringify(event).includes('private-person')));
  await context.close();

  const blocked = await browser.newContext();
  await blocked.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }));
  const blockedPage = await blocked.newPage();
  let sent = 0;
  await blocked.route(analytics, route => {
    sent++;
    return route.fulfill({ status: 204, headers: cors });
  });
  await blockedPage.goto(url());
  await blockedPage.locator('.submit-top').click();
  await blockedPage.getByRole('heading', { name: 'Contribute to Deal Index' }).waitFor();
  assert.equal(sent, 0);
  await blocked.close();
  console.log('Measurement smoke checks passed all eight events, privacy filtering, verification tags, and signup states.');
}
