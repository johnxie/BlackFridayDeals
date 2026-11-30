export interface Price {
  currency: string;
  amountMinor: number;
  originalMinor?: number;
  renewalMinor?: number;
  period: 'once' | 'month' | 'year';
}
export interface Deal {
  id: string;
  source: string;
  name: string;
  category: string;
  markets: string[];
  season: number;
  event: string;
  offer: string;
  terms: string;
  url: string;
  verifiedOn: string;
  provenance?: { method: 'manual' | 'api' | 'rss' | 'html'; evidenceUrl: string };
  addedOn?: string;
  description?: string;
  discountPercent?: number;
  discountKind?: 'up-to';
  pricingType?: 'free' | 'lifetime';
  featured?: boolean;
  code?: string;
  price?: Price;
  startsOn?: string;
  startsAt?: string;
  endsOn?: string;
  endsAt?: string;
}
export interface SearchableDeal extends Deal {
  sourceName: string;
  categoryName: string;
  marketNames: string[];
}
export type Sort = 'latest' | 'discount' | 'expiry';
export type PriceFilter = '' | 'free' | 'lifetime' | 'priced';
export interface Filters {
  q: string;
  category: string;
  country: string;
  price: PriceFilter;
  maxPrice: number | null;
  currency: string;
  discount: number;
  sort: Sort;
  saved: boolean;
}
export const defaultFilters: Filters = {
  q: '', category: '', country: '', price: '', maxPrice: null, currency: '', discount: 0, sort: 'latest', saved: false,
};
export const isFree = (deal: Deal) => deal.category === 'free' || deal.pricingType === 'free' || deal.price?.amountMinor === 0;
export const isLifetime = (deal: Deal) => deal.category === 'lifetime-deals' || deal.pricingType === 'lifetime';

export function expiry(deal: Pick<Deal, 'endsAt' | 'endsOn'>): number {
  if (deal.endsAt) return Date.parse(deal.endsAt);
  // Date-only records include their listed UTC day, as in the catalog exports.
  if (deal.endsOn) return Date.parse(deal.endsOn) + 24 * 60 * 60 * 1000;
  return Infinity;
}
export function availability(deal: Pick<Deal, 'endsAt' | 'endsOn' | 'startsAt' | 'startsOn'>, now: number) {
  if (now >= expiry(deal)) return 'Ended';
  const start = deal.startsAt ?? deal.startsOn;
  if (start && now < Date.parse(start)) return 'Upcoming';
  if (!Number.isFinite(expiry(deal))) return 'End date unconfirmed';
  return 'Within published window';
}

export function currentOfferAction(state: ReturnType<typeof availability>) {
  return state === 'Within published window' || state === 'End date unconfirmed';
}

export function serializeDealData(deals: SearchableDeal[]) {
  return JSON.stringify(deals).replaceAll('<', '\\u003c');
}
export function isExpiring(deal: Deal, now: number) {
  return availability(deal, now) === 'Within published window' && expiry(deal) - now <= 72 * 60 * 60 * 1000;
}

export function readFilters(params: URLSearchParams): Filters {
  const price = params.get('price');
  const sort = params.get('sort');
  const discount = Number(params.get('discount'));
  const budget = params.get('maxPrice') ?? '';
  const currency = params.get('currency') ?? '';
  const maxPrice = /^\d{1,9}(?:\.\d{1,4})?$/.test(budget) && /^[A-Z]{3}$/.test(currency) ? Number(budget) : null;
  return {
    q: (params.get('q') ?? '').trim().slice(0, 160),
    category: params.get('category') ?? '',
    country: params.get('country') ?? '',
    price: price === 'free' || price === 'lifetime' || price === 'priced' ? price : '',
    maxPrice,
    currency: maxPrice === null ? '' : currency,
    discount: [25, 50, 75].includes(discount) ? discount : 0,
    sort: sort === 'discount' || sort === 'expiry' ? sort : 'latest',
    saved: params.get('saved') === '1',
  };
}

export function writeFilters(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.category) params.set('category', filters.category);
  if (filters.country) params.set('country', filters.country);
  if (filters.price) params.set('price', filters.price);
  if (filters.maxPrice !== null) {
    params.set('maxPrice', String(filters.maxPrice));
    params.set('currency', filters.currency);
  }
  if (filters.discount) params.set('discount', String(filters.discount));
  if (filters.sort !== 'latest') params.set('sort', filters.sort);
  if (filters.saved) params.set('saved', '1');
  return params;
}

export function matchesMarket(deal: Deal, market: string) {
  return !market || deal.markets.includes(market) || (market !== 'GLOBAL' && deal.markets.includes('GLOBAL'));
}

export function selectDeals(deals: SearchableDeal[], filters: Filters, bookmarks = new Set<string>(), now = Date.now()) {
  const query = filters.q.normalize('NFKC').toLocaleLowerCase('en').split(/\s+/).filter(Boolean);
  return deals.filter(deal => {
    const fields = [deal.name, deal.offer, deal.description, deal.terms, deal.categoryName, deal.sourceName, deal.code, ...deal.marketNames];
    const haystack = fields.join(' ').normalize('NFKC').toLocaleLowerCase('en');
    return query.every(word => haystack.includes(word)) &&
      (!filters.category || deal.category === filters.category) &&
      matchesMarket(deal, filters.country) &&
      (!filters.discount || (deal.discountPercent ?? -1) >= filters.discount) &&
      (filters.maxPrice === null || (deal.price?.currency === filters.currency &&
        deal.price.amountMinor <= filters.maxPrice * 10 ** currencyDigits(filters.currency) + 1e-6)) &&
      (!filters.saved || bookmarks.has(deal.id)) &&
      (filters.price !== 'free' || isFree(deal)) &&
      (filters.price !== 'lifetime' || isLifetime(deal)) &&
      (filters.price !== 'priced' || Boolean(deal.price && deal.price.amountMinor > 0));
  }).sort((a, b) => {
    const newest = (b.addedOn ?? b.verifiedOn).localeCompare(a.addedOn ?? a.verifiedOn);
    if (filters.sort === 'discount') {
      const difference = (b.discountPercent ?? -1) - (a.discountPercent ?? -1);
      if (difference) return difference;
    }
    if (filters.sort === 'expiry') {
      const aExpiry = expiry(a) > now ? expiry(a) : Infinity;
      const bExpiry = expiry(b) > now ? expiry(b) : Infinity;
      if (aExpiry !== bExpiry) return aExpiry - bExpiry;
    }
    return newest || a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id, 'en');
  });
}

export function formatMoney(minor: number, currency: string) {
  const format = new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' });
  return format.format(minor / 10 ** currencyDigits(currency));
}

function currencyDigits(currency: string) {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
}
