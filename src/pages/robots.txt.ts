import type { APIRoute } from 'astro';
import { asset } from '../lib/catalog.ts';

export const GET: APIRoute = ({ site }) => new Response(
  `User-agent: *\nAllow: /\nSitemap: ${new URL(asset('sitemap.xml'), site)}\n`,
  { headers: { 'Content-Type': 'text/plain' } },
);
