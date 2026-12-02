import type { APIRoute } from 'astro';
import { deals, markets, path, seasons } from '../lib/catalog.ts';
import { categoryEntries, indexCategory, indexMarket, searchable, yearDeals } from '../lib/browse-index.ts';
import { guides } from '../lib/offer-guides.ts';

export const GET: APIRoute = ({ site }) => {
  const routes = ['', 'deals', 'categories', 'countries', 'sources', 'submit', 'about', 'open-data', 'black-friday', 'guides'];
  for (const year of seasons) {
    if (yearDeals(year).length) routes.push('black-friday/' + year);
    if (year > 2026 && deals.some(deal => deal.season === year && deal.event === 'cyber-monday')) routes.push('cyber-monday/' + year);
  }
  for (const [key] of categoryEntries) {
    if (indexCategory(key)) routes.push('categories/' + key);
  }
  for (const key of Object.keys(markets)) {
    if (indexMarket(key)) routes.push('countries/' + key.toLowerCase());
  }
  for (const guide of guides) {
    if (guide.indexable) routes.push('guides/' + guide.slug);
  }
  for (const deal of deals.filter(searchable)) routes.push('deals/' + deal.id);
  const urls = routes.map(route => `<url><loc>${new URL(path(route), site)}</loc></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } });
};
