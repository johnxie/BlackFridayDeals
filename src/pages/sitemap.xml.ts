import type { APIRoute } from 'astro';
import { categories, config, deals, markets, path, seasons } from '../lib/catalog.ts';
import { isFree, isLifetime } from '../lib/deals.ts';

export const GET: APIRoute = ({ site }) => {
  const current = deals.filter(deal => deal.season === config.season);
  const routes = ['', 'deals', 'categories', 'countries', 'sources', 'submit', 'about', 'open-data', 'black-friday'];
  for (const year of seasons) {
    if (deals.some(deal => deal.season === year)) routes.push('black-friday/' + year);
  }
  for (const key of Object.keys(categories)) {
    const listed = current.some(deal => key === 'free' ? isFree(deal) : key === 'lifetime-deals' ? isLifetime(deal) : deal.category === key);
    if (listed) routes.push('categories/' + key);
  }
  if (current.some(deal => ['hosting-cloud', 'domains-ssl'].includes(deal.category))) routes.push('categories/hosting-domains');
  for (const key of Object.keys(markets)) {
    if (current.some(deal => deal.markets.includes(key))) routes.push('countries/' + key.toLowerCase());
  }
  for (const deal of deals) routes.push('deals/' + deal.id);
  const urls = routes.map(route => `<url><loc>${new URL(path(route), site)}</loc></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } });
};
