import { availability, currentOfferAction } from '../lib/deals.ts';

const bookmarksKey = 'deal-index-bookmarks';
const themeKey = 'deal-index-theme';
function readBookmarks() {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(bookmarksKey) ?? '[]');
    return new Set(Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : []);
  } catch { return new Set<string>(); }
}
let bookmarks = readBookmarks();
export const getBookmarks = () => bookmarks;

let timeout: number | undefined;
function notify(message: string) {
  const toast = document.querySelector<HTMLElement>('[data-toast]');
  if (!toast) return;
  toast.textContent = message;
  window.clearTimeout(timeout);
  timeout = window.setTimeout(() => { toast.textContent = ''; }, 3200);
}

async function copy(text: string, success: string, promptText: string) {
  try {
    await navigator.clipboard.writeText(text);
    notify(success);
  } catch {
    window.prompt(promptText, text);
  }
}

function syncBookmarks() {
  document.querySelectorAll<HTMLButtonElement>('[data-bookmark]').forEach(button => {
    const isSaved = bookmarks.has(button.dataset.bookmark!);
    button.setAttribute('aria-pressed', String(isSaved));
    button.title = isSaved ? 'Remove bookmark' : 'Save deal';
  });
}
function syncThemeLabel() {
  const light = document.documentElement.dataset.theme === 'light';
  document.querySelector('[data-theme-toggle]')?.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
}
function syncAvailability() {
  const now = Date.now();
  document.querySelectorAll<HTMLElement>('[data-deal-card]').forEach(card => {
    const state = availability({ endsAt: card.dataset.endsAt, endsOn: card.dataset.endsOn, startsAt: card.dataset.starts }, now);
    const label = card.querySelector<HTMLElement>('[data-deal-status]');
    if (label) { label.textContent = state; label.dataset.state = state; }
    const current = currentOfferAction(state);
    const coupon = card.querySelector<HTMLButtonElement>('[data-coupon]');
    if (coupon) {
      coupon.disabled = !current;
      coupon.hidden = !current;
    }
    const visit = card.querySelector('[data-visit-label]');
    if (visit) visit.textContent = current ? 'Visit deal' : 'View merchant page';
    if (card.closest('[data-live-section]')) card.hidden = state !== 'Within published window';
  });
  document.querySelectorAll<HTMLElement>('[data-live-section]').forEach(section => {
    const empty = section.querySelector<HTMLElement>('[data-window-empty]');
    if (empty) empty.hidden = section.querySelector('[data-deal-card]:not([hidden])') !== null;
  });
}
syncBookmarks();
syncThemeLabel();
syncAvailability();
window.addEventListener('pageshow', syncAvailability);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') syncAvailability();
});
document.addEventListener('keydown', event => {
  const menu = document.querySelector<HTMLDetailsElement>('.mobile-nav[open]');
  if (event.key === 'Escape' && menu?.contains(document.activeElement)) {
    menu.open = false;
    menu.querySelector('summary')?.focus();
  }
});
window.addEventListener('storage', event => {
  if (event.key === bookmarksKey || event.key === null) {
    bookmarks = readBookmarks();
    syncBookmarks();
    document.dispatchEvent(new Event('deal-bookmarks'));
  }
  if (event.key === themeKey || event.key === null) {
    document.documentElement.dataset.theme = event.newValue === 'light' ? 'light' : 'dark';
    syncThemeLabel();
  }
});

document.addEventListener('click', async event => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLButtonElement>('button');
  if (!button) return;
  if (button.hasAttribute('data-theme-toggle')) {
    const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(themeKey, theme); } catch { notify('Theme changed for this page. Browser storage is unavailable.'); }
    syncThemeLabel();
  } else if (button.dataset.bookmark) {
    const id = button.dataset.bookmark;
    const removed = bookmarks.delete(id);
    if (!removed) bookmarks.add(id);
    try {
      localStorage.setItem(bookmarksKey, JSON.stringify([...bookmarks]));
      notify(removed ? 'Deal removed from saved.' : 'Deal saved.');
    } catch { notify('Browser storage is unavailable. This change lasts until you leave the page.'); }
    syncBookmarks();
    document.dispatchEvent(new Event('deal-bookmarks'));
  } else if (button.dataset.coupon) {
    syncAvailability();
    if (!button.disabled) await copy(button.dataset.coupon, 'Coupon copied.', 'Copy this coupon code');
    else notify('This coupon is outside its published window.');
  } else if (button.dataset.share) {
    const url = new URL(button.dataset.share, location.href).href;
    if (typeof navigator.share === 'function') {
      try { await navigator.share({ title: button.dataset.shareTitle, url }); return; }
      catch (error) { if (error instanceof DOMException && error.name === 'AbortError') return; }
    }
    await copy(url, 'Deal link copied.', 'Copy this deal link');
  }
});
