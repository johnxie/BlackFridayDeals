import { attribution, measurementPayload, plausibleDomain, publicEndpoint, safeSearch } from '../lib/measurement.ts';

const root = document.documentElement;
const endpoint = publicEndpoint(root.dataset.analyticsEndpoint);
const canonical = root.dataset.analyticsUrl;
const domain = plausibleDomain(root.dataset.analyticsDomain);
const browser = navigator as Navigator & { globalPrivacyControl?: boolean };

if (endpoint && canonical && !browser.globalPrivacyControl && navigator.doNotTrack !== '1') {
  const url = new URL(location.href);
  const page = new URL(canonical);
  const context = attribution(url, document.referrer);
  function send(event: string, properties: Record<string, string> = {}) {
    void fetch(endpoint, {
      method: 'POST', body: JSON.stringify(measurementPayload(event, page, context, properties, domain)),
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, credentials: 'omit', referrerPolicy: 'no-referrer',
      keepalive: true, cache: 'no-store', redirect: 'error', mode: domain ? 'no-cors' : 'cors',
    }).catch(() => {});
  }

  send('page_view');
  const recorded = new Set<string>();
  function recordSearch(value: string) {
    const term = safeSearch(value);
    if (!term || recorded.has(term)) return;
    recorded.add(term);
    send('search_query', { term });
  }
  if (document.querySelector('[data-deal-filters]')) recordSearch(url.searchParams.get('q') ?? '');
  document.querySelector('[data-deal-filters] input[name="q"]')?.addEventListener('change', event => {
    if (event.target instanceof HTMLInputElement) recordSearch(event.target.value);
  });

  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const element = event.target.closest<HTMLAnchorElement | HTMLButtonElement>('a, button');
    if (!element) return;
    const deal = element.closest<HTMLElement>('[data-deal-card]')?.dataset.dealCard;
    if (element.hasAttribute('data-coupon') && !element.hasAttribute('disabled') && deal) {
      send('coupon_copy_click', { deal });
    }
    if (!(element instanceof HTMLAnchorElement)) return;
    const target = new URL(element.href, location.href);
    const category = element.dataset.trackCategory;
    const listing = element.dataset.trackDeal;
    if (listing && element.closest('[data-search-suggestions]')) {
      recordSearch(document.querySelector<HTMLInputElement>('[data-global-search] input[name="q"]')?.value ?? '');
    }
    if (category) send('category_click', { category });
    if (listing) send('deal_click', { deal: listing, stage: element.hasAttribute('data-merchant') ? 'merchant' : 'listing' });
    const submit = element.dataset.trackSubmit;
    if (submit) send('submit_deal_click', { stage: submit });
    if (target.hostname === 'github.com' && target.protocol === 'https:') {
      send('github_outbound_click', { placement: element.dataset.starPlacement ?? 'link' });
    }
  });
  document.querySelector('[data-newsletter]')?.addEventListener('newsletter-confirmed', () => {
    send('newsletter_signup_confirmed');
  }, { once: true });
}
