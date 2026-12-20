export const SEARCH_LIMIT = 12;

export type SiteSearchKind = 'News' | 'Event' | 'Directory' | 'Guide' | 'Page' | 'Notice' | 'Court' | 'Social' | 'Service';

export type SiteSearchItem = {
  title: string;
  kind: SiteSearchKind;
  href: string;
  snippet: string;
  meta: string;
  haystack: string;
};

export type SiteSearchHit = Omit<SiteSearchItem, 'haystack'>;

export function normalizeSearchText(value: string) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokensOf(value: string) {
  return normalizeSearchText(value).split(' ').filter(Boolean);
}

function scoreItem(item: SiteSearchItem, query: string, tokens: string[]) {
  const title = normalizeSearchText(item.title);
  const haystack = normalizeSearchText(`${item.title} ${item.kind} ${item.snippet} ${item.meta} ${item.haystack}`);
  if (!tokens.every((token) => haystack.includes(token))) return 0;
  if (title === query) return 120;
  if (title.startsWith(query)) return 100;
  if (title.includes(query)) return 80;
  if (tokens.every((token) => title.includes(token))) return 60;
  return 20;
}

/** Live site search. An empty box matches nobody. Every query word must hit. */
export function matchSiteSearch(items: SiteSearchItem[], query: string, limit = SEARCH_LIMIT) {
  const text = query.trim();
  if (!text) return { results: [] as SiteSearchHit[], total: 0 };
  const normalized = normalizeSearchText(text);
  const tokens = tokensOf(text);
  if (!tokens.length) return { results: [] as SiteSearchHit[], total: 0 };
  const ranked = items
    .map((item) => ({ item, score: scoreItem(item, normalized, tokens) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title));
  return {
    results: ranked.slice(0, limit).map(({ item }) => ({
      title: item.title,
      kind: item.kind,
      href: item.href,
      snippet: item.snippet,
      meta: item.meta,
    })),
    total: ranked.length,
  };
}

export function clipSearchSnippet(value: string, max = 140) {
  const text = String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const word = cut.replace(/\s+\S*$/, '');
  return `${word || cut}…`;
}
