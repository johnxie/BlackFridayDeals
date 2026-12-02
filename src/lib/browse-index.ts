import { categories, config, deals, markets } from './catalog.ts';
import { availability, isFree, isLifetime, matchesMarket } from './deals.ts';

export const categoryEntries = [...Object.entries(categories), ['hosting-domains', 'Hosting & Domains']];
export const currentDeals = deals.filter(deal => deal.season === config.season || deal.event === 'evergreen');
export const atBuild = Date.now();

export function searchable(deal: (typeof deals)[number]) {
  return availability(deal, atBuild) !== 'Ended';
}

export function categoryDeals(key: string) {
  return currentDeals.filter(deal => key === 'free' ? isFree(deal) : key === 'lifetime-deals' ? isLifetime(deal) :
    key === 'hosting-domains' ? ['hosting-cloud', 'domains-ssl'].includes(deal.category) : deal.category === key);
}

export function indexCategory(key: string) {
  const current = categoryDeals(key).filter(searchable);
  if (['hosting-cloud', 'domains-ssl'].includes(key)) {
    return current.length > 0 && current.length !== categoryDeals('hosting-domains').filter(searchable).length;
  }
  return current.length > 0;
}

export function countryDeals(key: string) {
  return currentDeals.filter(deal => matchesMarket(deal, key));
}

export function indexMarket(key: string) {
  return key !== 'GLOBAL' && Object.hasOwn(markets, key) &&
    currentDeals.some(deal => deal.markets.includes(key) && searchable(deal));
}

export function yearDeals(year: number) {
  return deals.filter(deal => deal.season === year &&
    (deal.event === 'black-friday' || year === 2026 && deal.event === 'cyber-monday'));
}
