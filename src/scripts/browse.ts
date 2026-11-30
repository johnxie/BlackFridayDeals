import { defaultFilters, readFilters, selectDeals, writeFilters } from '../lib/deals.ts';
import type { Filters, SearchableDeal } from '../lib/deals.ts';
import { getBookmarks } from './interactions.ts';

const root = document.querySelector<HTMLElement>('[data-deal-browser]');
if (root) {
  const form = root.querySelector<HTMLFormElement>('[data-deal-filters]')!;
  const grid = root.querySelector<HTMLElement>('[data-deal-grid]')!;
  const count = root.querySelector<HTMLElement>('[data-result-count]')!;
  const empty = root.querySelector<HTMLElement>('[data-deal-empty]')!;
  const cards = new Map([...grid.querySelectorAll<HTMLElement>('[data-deal-card]')].map(card => [card.dataset.dealCard!, card]));
  const fields = Object.fromEntries([...form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[name]')].map(field => [field.name, field]));
  try {
    const deals: SearchableDeal[] = JSON.parse(root.querySelector('[data-deal-data]')?.textContent ?? '');
    function apply(filters: Filters, updateUrl: boolean) {
      const results = selectDeals(deals, filters, getBookmarks());
      const visible = new Set(results.map(deal => deal.id));
      const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      for (const [id, card] of cards) card.hidden = !visible.has(id);
      const currentOrder = [...grid.children].filter(child => !(child as HTMLElement).hidden).map(child => (child as HTMLElement).dataset.dealCard);
      if (results.some((deal, index) => deal.id !== currentOrder[index])) {
        for (const deal of results) grid.append(cards.get(deal.id)!);
        if (focused && grid.contains(focused) && !focused.closest('[hidden]')) focused.focus();
      }
      if (focused?.closest('[hidden]')) {
        fields.q.focus();
      }
      count.textContent = `${results.length} ${results.length === 1 ? 'deal' : 'deals'}`;
      empty.hidden = results.length !== 0;
      empty.textContent = filters.saved
        ? 'No saved deals match these filters. Save a deal with its bookmark button.'
        : deals.length ? 'No deals match these filters. Try a different search or clear your filters.' : 'No verified offers are listed here yet.';
      if (updateUrl) {
        const query = writeFilters(filters).toString();
        history.replaceState(history.state, '', location.pathname + (query ? '?' + query : '') + location.hash);
      }
    }

    function fromUrl() {
      const filters = readFilters(new URLSearchParams(location.search));
      for (const name of ['category', 'country'] as const) {
        const field = fields[name] as HTMLSelectElement;
        if (![...field.options].some(option => option.value === filters[name])) filters[name] = '';
      }
      fields.q.value = filters.q;
      fields.category.value = filters.category;
      fields.country.value = filters.country;
      fields.price.value = filters.price;
      if (fields.maxPrice) {
        const currency = fields.currency as HTMLSelectElement;
        if (filters.currency && [...currency.options].some(option => option.value === filters.currency)) {
          fields.maxPrice.value = String(filters.maxPrice);
          currency.value = filters.currency;
        } else {
          filters.maxPrice = null;
          filters.currency = '';
          fields.maxPrice.value = '';
          currency.selectedIndex = 0;
        }
      } else {
        filters.maxPrice = null;
        filters.currency = '';
      }
      fields.discount.value = filters.discount ? String(filters.discount) : '';
      fields.sort.value = filters.sort;
      (fields.saved as HTMLInputElement).checked = filters.saved;
      apply(filters, false);
    }

    function fromForm() {
      const params = new URLSearchParams([...new FormData(form)].map(([key, value]) => [key, String(value)]));
      apply(readFilters(params), true);
    }
    form.addEventListener('input', fromForm);
    form.addEventListener('submit', event => { event.preventDefault(); fromForm(); });
    form.addEventListener('reset', () => queueMicrotask(() => apply(defaultFilters, true)));
    window.addEventListener('popstate', fromUrl);
    document.addEventListener('deal-bookmarks', () => {
      if ((fields.saved as HTMLInputElement).checked) fromForm();
    });
    fromUrl();
  } catch {
    root.querySelector<HTMLElement>('[data-deal-error]')!.hidden = false;
    for (const card of cards.values()) card.hidden = false;
    for (const field of form.elements) (field as HTMLInputElement).disabled = true;
  }
}
