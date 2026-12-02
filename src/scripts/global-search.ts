import { availability, defaultFilters, selectDeals, type SearchableDeal } from '../lib/deals.ts';

const root = document.querySelector<HTMLElement>('[data-global-search]');
if (root) {
  const form = root.querySelector<HTMLFormElement>('form')!;
  const field = root.querySelector<HTMLInputElement>('input')!;
  const suggestions = root.querySelector<HTMLElement>('[data-search-suggestions]')!;
  const summary = root.querySelector<HTMLElement>('[data-search-summary]')!;
  const links = root.querySelector<HTMLUListElement>('[data-search-links]')!;
  try {
    const deals: SearchableDeal[] = JSON.parse(root.querySelector('[data-global-deals]')?.textContent ?? '');
    const count = document.querySelector('[data-active-total]');
    const updateCount = () => {
      const now = Date.now();
      if (count) count.textContent = deals.filter(deal => availability(deal, now) === 'Within published window').length.toLocaleString('en');
    };
    updateCount();
    window.addEventListener('pageshow', updateCount);
    window.addEventListener('focus', updateCount);
    const update = () => {
      const q = field.value.trim();
      suggestions.hidden = q.length < 2;
      if (suggestions.hidden) return;
      const results = selectDeals(deals, { ...defaultFilters, q });
      summary.textContent = results.length ? `${results.length} matching ${results.length === 1 ? 'deal' : 'deals'}` : 'No deals match this search.';
      links.replaceChildren(...results.slice(0, 5).map(deal => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = new URL(encodeURIComponent(deal.id) + '/', form.action).href;
        link.dataset.trackDeal = deal.id;
        link.textContent = deal.name;
        item.append(link);
        return item;
      }));
    };
    field.addEventListener('input', update);
    field.addEventListener('focus', update);
    root.addEventListener('focusout', event => {
      if (!(event.relatedTarget instanceof Node) || !root.contains(event.relatedTarget)) suggestions.hidden = true;
    });
    root.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !suggestions.hidden) {
        event.preventDefault();
        if (document.activeElement !== field) field.focus();
        suggestions.hidden = true;
      }
    });
  } catch {
    // The form still submits to the full catalog if suggestions cannot load.
  }
}
