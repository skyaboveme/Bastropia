import { matchSiteSearch, type SiteSearchItem } from '../lib/siteSearch.ts';

const INDEX_URL = '/search/index.json';

type SearchState = {
  items: SiteSearchItem[];
  ready: boolean;
  loading?: Promise<void>;
  active: number;
  timer: number;
};

function resultLinks(list: HTMLElement) {
  return [...list.querySelectorAll<HTMLAnchorElement>('a[data-search-hit]')];
}

function setActive(list: HTMLElement, index: number) {
  const links = resultLinks(list);
  links.forEach((link, i) => {
    const on = i === index;
    link.classList.toggle('is-active', on);
    if (on) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
  if (index >= 0) links[index]?.scrollIntoView({ block: 'nearest' });
}

export function bootHomeSearch() {
  const openers = document.querySelectorAll<HTMLElement>('[data-home-search-open]');
  const dialog = document.querySelector<HTMLDialogElement>('#home-search');
  const form = dialog?.querySelector<HTMLFormElement>('.home-search-form');
  const input = document.querySelector<HTMLInputElement>('#home-search-q');
  const list = document.querySelector<HTMLElement>('#home-search-results');
  const status = document.querySelector<HTMLElement>('#home-search-status');
  const empty = document.querySelector<HTMLElement>('#home-search-empty');
  const hint = document.querySelector<HTMLElement>('#home-search-hint');
  if (!dialog || !input || !list || !status || !empty || !hint) return;
  if (dialog.dataset.bound === '1') return;
  dialog.dataset.bound = '1';

  const state: SearchState = { items: [], ready: false, active: -1, timer: 0 };

  function paint() {
    const query = input.value;
    list.replaceChildren();
    state.active = -1;
    if (!query.trim()) {
      empty.hidden = true;
      hint.hidden = false;
      status.textContent = '';
      return;
    }
    hint.hidden = true;
    if (!state.ready) {
      status.textContent = 'Loading search.';
      empty.hidden = true;
      return;
    }
    const found = matchSiteSearch(state.items, query);
    if (!found.total) {
      empty.hidden = false;
      status.textContent = 'Nothing on the site matches that.';
      return;
    }
    empty.hidden = true;
    for (const hit of found.results) {
      const row = document.createElement('a');
      row.href = hit.href;
      row.className = 'home-search-hit';
      row.dataset.searchHit = '1';
      const kind = document.createElement('span');
      kind.className = 'home-search-kind';
      kind.textContent = hit.kind;
      const title = document.createElement('strong');
      title.textContent = hit.title;
      const meta = document.createElement('span');
      meta.className = 'home-search-meta';
      meta.textContent = hit.meta;
      row.append(kind, title, meta);
      if (hit.snippet) {
        const snippet = document.createElement('span');
        snippet.className = 'home-search-snippet';
        snippet.textContent = hit.snippet;
        row.append(snippet);
      }
      list.append(row);
    }
    status.textContent =
      found.total > found.results.length
        ? `Showing ${found.results.length} of ${found.total} matches.`
        : `${found.total} ${found.total === 1 ? 'match' : 'matches'}.`;
  }

  async function loadIndex() {
    if (state.ready) return;
    if (state.loading) return state.loading;
    state.loading = fetch(INDEX_URL, { headers: { accept: 'application/json' } })
      .then((response) => {
        if (!response.ok) throw new Error('index');
        return response.json();
      })
      .then((payload) => {
        state.items = Array.isArray(payload?.items) ? payload.items : [];
        state.ready = true;
        paint();
      })
      .catch(() => {
        status.textContent = 'Search did not load. Try the search page.';
        state.loading = undefined;
      });
    return state.loading;
  }

  function openSearch(event?: Event) {
    event?.preventDefault();
    if (!dialog.open) dialog.showModal();
    input.focus();
    void loadIndex();
    paint();
  }

  function closeSearch() {
    if (dialog.open) dialog.close();
  }

  openers.forEach((opener) => {
    opener.addEventListener('click', openSearch);
  });

  dialog.querySelectorAll('[data-home-search-close]').forEach((button) => {
    button.addEventListener('click', () => closeSearch());
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeSearch();
  });

  dialog.addEventListener('close', () => {
    window.clearTimeout(state.timer);
  });

  form?.addEventListener('submit', (event) => {
    const links = resultLinks(list);
    const target = links[state.active] ?? links[0];
    if (!target) return;
    event.preventDefault();
    target.click();
  });

  input.addEventListener('input', () => {
    window.clearTimeout(state.timer);
    state.timer = window.setTimeout(() => {
      void loadIndex();
      paint();
    }, 120);
  });

  input.addEventListener('keydown', (event) => {
    const links = resultLinks(list);
    if (event.key === 'ArrowDown' && links.length) {
      event.preventDefault();
      state.active = Math.min(links.length - 1, state.active + 1);
      setActive(list, state.active);
    } else if (event.key === 'ArrowUp' && links.length) {
      event.preventDefault();
      state.active = Math.max(0, state.active - 1);
      setActive(list, state.active);
    } else if (event.key === 'Enter') {
      const target = links[state.active] ?? links[0];
      if (target) {
        event.preventDefault();
        target.click();
      }
    } else if (event.key === 'Escape') {
      closeSearch();
    }
  });

  list.addEventListener('keydown', (event) => {
    const links = resultLinks(list);
    const current = links.findIndex((link) => link === document.activeElement);
    if (event.key === 'ArrowDown' && current >= 0) {
      event.preventDefault();
      const next = Math.min(links.length - 1, current + 1);
      links[next]?.focus();
      state.active = next;
      setActive(list, next);
    } else if (event.key === 'ArrowUp' && current >= 0) {
      event.preventDefault();
      if (current === 0) input.focus();
      else {
        links[current - 1]?.focus();
        state.active = current - 1;
        setActive(list, current - 1);
      }
    }
  });
}
