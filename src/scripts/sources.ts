const root = document.querySelector<HTMLElement>('[data-source-directory]');
if (root) {
  const form = root.querySelector<HTMLFormElement>('[data-source-form]')!;
  const entries = [...root.querySelectorAll<HTMLElement>('[data-source]')].map(card => ({
    card, search: card.textContent?.toLocaleLowerCase('en') ?? '',
  }));
  const more = root.querySelector<HTMLButtonElement>('[data-source-more]')!;
  const status = root.querySelector<HTMLElement>('[data-source-count]')!;
  const empty = root.querySelector<HTMLElement>('[data-source-empty]')!;
  let limit = 48;
  const params = new URLSearchParams(window.location.search);
  for (const name of ['market', 'category']) {
    const select = form.elements.namedItem(name);
    const requested = params.get(name);
    if (select instanceof HTMLSelectElement && requested && [...select.options].some(option => option.value === requested)) {
      select.value = requested;
    }
  }
  function render() {
    const data = new FormData(form);
    const query = String(data.get('q') ?? '').trim().toLocaleLowerCase('en');
    const market = String(data.get('market') ?? '');
    const category = String(data.get('category') ?? '');
    let count = 0;
    for (const { card, search } of entries) {
      const matches = (!market || card.dataset.markets?.split(',').includes(market)) &&
        (!category || card.dataset.categories?.split(',').includes(category)) &&
        (!data.has('reviewed') || Boolean(card.dataset.reviewed)) && search.includes(query);
      if (matches) count++;
      card.hidden = !matches || count > limit;
    }
    const shown = Math.min(count, limit);
    status.textContent = `${count} ${count === 1 ? 'source' : 'sources'}${count > shown ? ` · Showing ${shown}` : ''}`;
    more.hidden = count <= limit;
    empty.hidden = count !== 0;
  }
  const filter = () => { limit = 48; render(); };
  form.addEventListener('input', filter);
  form.addEventListener('submit', event => { event.preventDefault(); filter(); });
  more.addEventListener('click', () => {
    const previous = limit;
    limit += 48;
    render();
    entries.filter(({ card }) => !card.hidden)[previous]?.card.querySelector('a')?.focus();
  });
  render();
}
