import rawConfig from '../../data/catalog.json';
import rawDeals from '../../data/deals.json';
import rawSources from '../../data/sources.json';
import type { Deal, SearchableDeal } from './deals.ts';

export const config = rawConfig;
export const categories: Record<string, string> = config.categories;
export const markets: Record<string, string> = config.markets;
export const sources = rawSources;
export const repo = 'https://github.com/vidhyav656/BlackFridayDeals';
export const submission = repo + '/issues/new?template=submission.yml';
export const suggestSource = repo + '/issues/new?template=suggest-source.yml';
export const reportExpired = repo + '/issues/new?template=report-expired.yml';
export const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const path = (route = '') => base + '/' + route.replace(/^\//, '').replace(/\/$/, '') + (route ? '/' : '');
export const asset = (name: string) => base + '/' + name;
const sourceMap = new Map(sources.map(source => [source.id, source]));
export const sourceFor = (id: string) => sourceMap.get(id);

export const deals: SearchableDeal[] = (rawDeals as Deal[]).map(deal => ({
  ...deal,
  sourceName: sourceFor(deal.source)?.name ?? deal.source,
  categoryName: categories[deal.category],
  marketNames: deal.markets.map(market => markets[market]),
}));

export const seasons = [...new Set([config.season, ...deals.map(deal => deal.season)])].sort((a, b) => b - a);

export const shortcuts = [
  { slug: 'ai', label: 'AI Tools', icon: 'ai' },
  { slug: 'saas', label: 'SaaS', icon: 'saas' },
  { slug: 'developer-tools', label: 'Dev Tools', icon: 'dev' },
  { slug: 'hosting-domains', label: 'Hosting & Domains', icon: 'hosting' },
  { slug: 'lifetime-deals', label: 'Lifetime', icon: 'lifetime' },
  { slug: 'free', label: 'Free', icon: 'free' },
  { slug: 'gaming', label: 'Gaming', icon: 'gaming' },
  { slug: 'education', label: 'Education', icon: 'education' },
];
