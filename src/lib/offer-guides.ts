import memberships from '../../data/offer-guides.json';
import { deals } from './catalog.ts';
import { searchable } from './browse-index.ts';

const descriptions: Record<keyof typeof memberships, { title: string; summary: string; advice: string }> = {
  'student-software': {
    title: 'Student software deals',
    summary: 'Find education pricing and free software licenses with published eligibility and usage terms.',
    advice: 'Check how often your school status must be reverified and whether the license permits commercial work. Keep personal and coursework accounts separate if your school requires it.',
  },
  'mac-apps': {
    title: 'Mac app deals',
    summary: 'Find Mac software pricing with merchant evidence and platform or eligibility notes.',
    advice: 'Check the macOS version and chip requirements for each app. Compare subscription access to one-time App Store purchases before choosing a plan.',
  },
  'lifetime-saas': {
    title: 'Lifetime SaaS deals',
    summary: 'Find hosted software with a published one-time plan and check its limits before buying.',
    advice: 'Compare what the purchased tier includes with the service’s monthly tiers. Check limits on users, calendars, integrations, and support.',
  },
  'christmas-software-2026': {
    title: 'Christmas software deals 2026',
    summary: 'Compare software offers merchants explicitly publish for Christmas 2026.',
    advice: 'Check the merchant’s local deadline and whether you can gift or transfer a license.',
  },
  'new-year-software-2027': {
    title: 'New Year software deals 2027',
    summary: 'Find software promotions merchants explicitly publish for New Year 2027.',
    advice: 'Check whether the promotion is limited to new accounts and compare the full renewal term.',
  },
};

export const guides = Object.entries(descriptions).map(([slug, copy]) => {
  const ids: readonly string[] = memberships[slug as keyof typeof memberships];
  return { slug, ...copy, offers: deals.filter(deal => ids.includes(deal.id)) };
}).filter(guide => guide.offers.length > 0).map(guide => ({
  ...guide, indexable: /-20\d{2}$/.test(guide.slug) || guide.offers.some(searchable),
}));
