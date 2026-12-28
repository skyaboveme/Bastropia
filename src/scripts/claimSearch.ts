import { directoryClaimHref, indexRowClaimable } from '../lib/directoryClaim.ts';
import { directoryMatcher, rankDirectoryRows, type MatchRow } from '../lib/directoryMatch.ts';
import { featuredFunnelEventParams, sanitizeFeaturedFunnel, withFeaturedFunnel } from '../lib/featuredFunnel.ts';

export type ClaimIndexRow = MatchRow & {
  id: string;
  b?: string;
  k?: number;
  r?: number;
};

const LIMIT = 12;

/** Same matcher and rank as the directory search. An empty box matches nobody. */
export function claimResultRows<T extends ClaimIndexRow>(rows: T[], query: string, limit = LIMIT) {
  const text = query.trim();
  if (!text) return { rows: [] as T[], total: 0 };
  const matcher = directoryMatcher();
  const found = matcher.search(rows, text);
  const seen = new Set(found.map((row) => row.id));
  const extra = found.countywide.filter((row) => row.id && !seen.has(row.id));
  const ranked = rankDirectoryRows([...found, ...extra], found.units);
  return { rows: ranked.slice(0, limit), total: ranked.length };
}

export function bootClaimSearch() {
  const input = document.querySelector<HTMLInputElement>('#claim-q');
  const list = document.querySelector<HTMLUListElement>('#claim-results');
  const miss = document.querySelector<HTMLElement>('#claim-miss');
  const more = document.querySelector<HTMLElement>('#claim-more');
  const status = document.querySelector<HTMLElement>('#claim-status');
  const form = document.querySelector<HTMLFormElement>('#claim-search');
  if (!input || !list || !miss || !status) return;

  let rows: ClaimIndexRow[] = [];
  let ready = false;
  let loading: Promise<void> | undefined;
  let timer = 0;

  function paint() {
    const query = input!.value;
    list!.replaceChildren();
    if (more) more.hidden = true;
    if (!query.trim()) {
      miss!.hidden = true;
      status!.textContent = '';
      return;
    }
    if (!ready) {
      status!.textContent = 'Loading the directory.';
      return;
    }
    const found = claimResultRows(rows, query);
    const funnel = sanitizeFeaturedFunnel({
      utmSource: form?.dataset.utmSource || '',
      utmMedium: form?.dataset.utmMedium || '',
      utmCampaign: form?.dataset.utmCampaign || '',
      utmContent: form?.dataset.utmContent || '',
      ref: form?.dataset.ref || '',
    });
    const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
    if (typeof gtag === 'function') {
      gtag('event', 'featured_lookup', { search_term: query.trim().slice(0, 80), ...featuredFunnelEventParams(funnel) });
    }
    if (!found.total) {
      miss!.hidden = false;
      status!.textContent = 'Nothing matches that name.';
      return;
    }
    miss!.hidden = true;
    for (const row of found.rows) {
      if (!row.id || !row.n) continue;
      const item = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = row.n;
      const town = document.createElement('span');
      town.className = 'claim-town';
      town.textContent = row.t || 'Bastrop County';
      item.append(name, town);
      if (indexRowClaimable(row)) {
        const link = document.createElement('a');
        link.className = 'button';
        link.href = withFeaturedFunnel(
          directoryClaimHref(row.id, {
            utmSource: form?.dataset.utmSource || '',
            utmCampaign: form?.dataset.utmCampaign || '',
            listingSlug: form?.dataset.listingSlug || '',
            heardFrom: form?.dataset.heardFrom || '',
          }),
          funnel,
        );
        link.textContent = 'Claim this listing';
        link.setAttribute('aria-label', `Claim the listing for ${row.n}`);
        link.addEventListener('click', () => {
          if (typeof gtag === 'function') {
            gtag('event', 'featured_claim_start', featuredFunnelEventParams(funnel));
          }
        });
        item.append(link);
      } else {
        const note = document.createElement('p');
        note.className = 'claim-managed';
        note.textContent = 'Already managed';
        item.append(note);
      }
      list!.append(item);
    }
    if (more) more.hidden = found.total <= found.rows.length;
    status!.textContent =
      found.total > found.rows.length
        ? `Showing ${found.rows.length} of ${found.total} matches.`
        : `${found.total} ${found.total === 1 ? 'match' : 'matches'}.`;
  }

  async function loadIndex() {
    if (ready) return;
    if (loading) return loading;
    loading = fetch('/directory/index.json', { headers: { accept: 'application/json' } })
      .then((response) => {
        if (!response.ok) throw new Error('index');
        return response.json();
      })
      .then((payload) => {
        rows = Array.isArray(payload?.rows) ? payload.rows : [];
        ready = true;
        paint();
      })
      .catch(() => {
        status!.textContent = 'The directory list did not load. Try again.';
        loading = undefined;
      });
    return loading;
  }

  function schedule() {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      void loadIndex();
      paint();
    }, 120);
  }

  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    window.clearTimeout(timer);
    void loadIndex();
    paint();
  });
  const initial = new URLSearchParams(window.location.search).get('q') || '';
  if (initial.trim()) {
    input.value = initial.trim().slice(0, 80);
    void loadIndex();
  }
  input.addEventListener('focus', () => {
    void loadIndex();
  });
  input.addEventListener('input', schedule);
}
