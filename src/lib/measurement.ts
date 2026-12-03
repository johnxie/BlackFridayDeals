export const safeSearches = [
  'ai tools', 'developer tools', 'saas', 'lifetime deals', 'hosting', 'domains', 'student software',
  'mac apps', 'black friday', 'cyber monday', 'christmas software', 'new year software', 'free software',
] as const;

const allowedCampaigns: Record<string, readonly string[]> = {
  utm_source: ['github', 'newsletter', 'reddit', 'linkedin', 'bluesky', 'hacker-news', 'indie-hackers', 'devto', 'product-hunt', 'x'],
  utm_medium: ['social', 'email', 'referral'],
  utm_campaign: ['deal-index-launch', 'christmas-2026', 'new-year-2027', 'black-friday-2027', 'cyber-monday-2027', 'student-software'],
  utm_content: ['readme', 'launch-post', 'roundup', 'release-notes', 'editorial-guide'],
};

export function safeSearch(value: string): string | undefined {
  const normalized = value.trim().toLowerCase().replace(/\s+/g, ' ');
  return safeSearches.find(term => term === normalized);
}

export function attribution(url: URL, referrer: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, allowed] of Object.entries(allowedCampaigns)) {
    const candidate = url.searchParams.get(key);
    if (candidate && allowed.includes(candidate)) result[key] = candidate;
  }
  if (!referrer) return result;
  try {
    const refer = new URL(referrer);
    if (!['http:', 'https:'].includes(refer.protocol)) return result;
    if (refer.origin === url.origin) return result;
    const host = refer.hostname.replace(/^www\./, '');
    const labels: Record<string, string> = {
      'google.com': 'google', 'google.co.uk': 'google', 'google.co.in': 'google', 'bing.com': 'bing',
      'duckduckgo.com': 'duckduckgo', 'github.com': 'github', 'reddit.com': 'reddit',
      'news.ycombinator.com': 'hacker-news', 'linkedin.com': 'linkedin', 'bsky.app': 'bluesky',
      'x.com': 'x', 't.co': 'x', 'dev.to': 'devto', 'producthunt.com': 'product-hunt',
    };
    result.referral = Object.hasOwn(labels, host) ? labels[host] : 'other';
  } catch {
    // Invalid referrers carry no attribution.
  }
  return result;
}

export function publicEndpoint(value: unknown): string {
  if (typeof value !== 'string' || !value) return '';
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash) return url.href;
  } catch {
    // A malformed optional endpoint leaves the feature disabled.
  }
  return '';
}

export function verificationToken(value: unknown): string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{4,256}$/.test(value) ? value : '';
}

export function plausibleDomain(value: unknown): string {
  return typeof value === 'string' && /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value) ? value : '';
}

export function measurementPayload(event: string, canonical: URL, context: Record<string, string>,
  properties: Record<string, string>, domain = '') {
  if (!domain) return { event, path: canonical.pathname, properties: { ...context, ...properties } };
  const safeUrl = new URL(canonical.pathname, canonical.origin);
  for (const [name, value] of Object.entries(context)) {
    if (name.startsWith('utm_')) safeUrl.searchParams.set(name, value);
  }
  return {
    domain, name: event === 'page_view' ? 'pageview' : event, url: safeUrl.href,
    props: { ...context, ...properties },
  };
}

export function confirmedSignup(payload: unknown): boolean {
  return typeof payload === 'object' && payload !== null && Object.hasOwn(payload, 'status') &&
    (payload as { status: unknown }).status === 'confirmed';
}
