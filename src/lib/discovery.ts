export const categoryGuides: Record<string, { title: string; tip: string }> = {
  ai: { title: 'AI tool deals', tip: 'Check the included credits or usage limits, whether the discount covers monthly or annual plans, and the renewal price.' },
  saas: { title: 'SaaS deals', tip: 'Check whether the offer applies to existing accounts, how many seats are included, and what the next billing period costs.' },
  'developer-tools': { title: 'Developer tool deals', tip: 'Compare personal and commercial licenses, supported platforms, team seats, and whether updates are included.' },
  'hosting-domains': { title: 'Hosting and domain deals', tip: 'Compare the upfront term with renewal pricing. Check transfer rules, regional pricing, and separately billed domain or SSL fees.' },
  'lifetime-deals': { title: 'Lifetime deals', tip: 'Read the license tier, usage limits, support terms, and whether the merchant includes future features or upgrades.' },
  free: { title: 'Free deals', tip: 'Check the redemption deadline and whether the merchant requires a payment method or starts a paid subscription later.' },
  gaming: { title: 'Gaming deals', tip: 'Check the platform, edition, region lock, and whether downloadable content needs the base game.' },
  education: { title: 'Education deals', tip: 'Check how long you can access the material, whether certification is included, and who qualifies for the offer.' },
};

export const marketGuides: Record<string, string> = {
  US: 'Check the final price for state sales tax and shipping before comparing US offers.',
  IN: 'Check whether the page lists local billing in INR, whether GST is included, and which payment methods qualify.',
  GB: 'Confirm the GBP total, VAT treatment, delivery coverage, and whether the coupon is valid in the UK storefront.',
  CA: 'Check that the offer is for the Canadian storefront and compare the total in CAD with provincial tax and delivery.',
  AU: 'Check the AUD total, GST, delivery exclusions, and deadlines shown in the seller’s time zone.',
  DE: 'Confirm the German storefront, the displayed VAT-inclusive price, and any regional license restriction.',
  FR: 'Check the French checkout price and whether the promotion is limited to new subscribers.',
  SG: 'Check the Singapore storefront, the SGD checkout price, and GST or shipping for physical items.',
  EU: 'Compare the checkout price and delivery terms for your member state. EU coverage can vary by country.',
};

export function saleDates(year: number) {
  const thursday = 22 + (4 - new Date(Date.UTC(year, 10, 22)).getUTCDay() + 7) % 7;
  return {
    friday: new Date(Date.UTC(year, 10, thursday + 1)),
    monday: new Date(Date.UTC(year, 10, thursday + 4)),
  };
}
