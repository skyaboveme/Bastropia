/** Pure selection for the Texas breaking box. No network. */

export const FRESH_MS = 3 * 60 * 60 * 1000;
export const WIDE_MS = 12 * 60 * 60 * 1000;
export const BREAKING_LIMIT = 5;

export const BREAKING_USER_AGENT = 'Bastropia/1.0 (+https://bastropia.com; contact: howdy@bastropia.com)';

/** Outlets Steve has not approved, plus the site we never pull. */
const blockedHosts = [
  'smithvilletexasnews.com',
  'kvue.com',
  'khou.com',
  'wfaa.com',
  'kens5.com',
];

const breakingWords = [
  'shooting',
  'shot',
  'shots',
  'gunman',
  'gunfire',
  'crash',
  'collision',
  'explosion',
  'explode',
  'exploded',
  'blast',
  'evacuation',
  'evacuate',
  'evacuated',
  'tornado',
  'hurricane',
  'wildfire',
  'flood',
  'flooding',
  'outage',
  'arrest',
  'arrested',
  'killed',
  'dead',
  'death',
  'fatal',
  'disaster',
  'blue alert',
  'amber alert',
  'governor',
  'stabbing',
  'lockdown',
  'manhunt',
  'hostage',
];

const stopWords = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'after', 'over', 'into', 'near', 'says', 'said',
  'texas', 'county', 'about', 'have', 'has', 'was', 'were', 'are', 'its', 'his', 'her', 'their',
]);

export type BreakingCandidate = {
  title: string;
  outlet: string;
  url: string;
  published: string;
  categories?: string[];
  /** Set for National Weather Service alerts. */
  severity?: string;
  event?: string;
};

export type BreakingStory = {
  title: string;
  outlet: string;
  url: string;
  published: string;
};

function clean(value: string) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function tagText(block: string, name: string) {
  const found: string[] = [];
  const pattern = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'gi');
  for (const match of block.matchAll(pattern)) found.push(clean(match[1]));
  return found.filter(Boolean);
}

/** A date with no clock is noon Central (UTC-6), so a same-day DPS item can still qualify. */
export function publishedInstant(raw: string): string | null {
  const text = raw.trim();
  const dateOnly = text.match(/^([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})$/);
  if (dateOnly) {
    const at = new Date(`${dateOnly[1]} ${dateOnly[2]}, ${dateOnly[3]} 12:00:00 GMT-0600`);
    return Number.isNaN(at.getTime()) ? null : at.toISOString();
  }
  const at = new Date(text);
  return Number.isNaN(at.getTime()) ? null : at.toISOString();
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

export function allowedStoryUrl(url: string) {
  const host = hostOf(url);
  if (!host || !url.startsWith('https://')) return false;
  return !blockedHosts.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
}

function matchesWords(text: string) {
  return breakingWords.some((word) => new RegExp(`\\b${word.replace(/\s+/g, '\\s+')}\\b`, 'i').test(text));
}

export function isBreakingCandidate(item: BreakingCandidate) {
  if (item.severity || item.event) {
    const severity = (item.severity || '').toLowerCase();
    if (severity === 'extreme' || severity === 'severe') return true;
    return /\bwarning\b/i.test(item.event || item.title);
  }
  const hay = `${item.title} ${(item.categories ?? []).join(' ')}`;
  return matchesWords(hay);
}

function tokens(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !stopWords.has(word));
}

/** Same story across outlets: enough shared words relative to the shorter headline. */
export function sameStory(left: string, right: string) {
  const a = new Set(tokens(left));
  const b = new Set(tokens(right));
  if (!a.size || !b.size) return false;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  const overlap = shared / Math.min(a.size, b.size);
  return shared >= 3 && overlap >= 0.6;
}

export function selectBreaking(items: BreakingCandidate[], now = Date.now()): BreakingStory[] {
  const qualifying = items.filter((item) => {
    if (!item.title || !allowedStoryUrl(item.url) || !isBreakingCandidate(item)) return false;
    const at = Date.parse(item.published);
    return Number.isFinite(at) && at <= now && now - at <= WIDE_MS;
  });
  const fresh = qualifying.filter((item) => now - Date.parse(item.published) <= FRESH_MS);
  const pool = fresh.length >= 3 ? fresh : qualifying;
  const sorted = [...pool].sort((a, b) => Date.parse(b.published) - Date.parse(a.published));
  const kept: BreakingStory[] = [];
  for (const item of sorted) {
    if (kept.some((chosen) => sameStory(chosen.title, item.title))) continue;
    kept.push({
      title: item.title,
      outlet: item.outlet,
      url: item.url,
      published: item.published,
    });
    if (kept.length === BREAKING_LIMIT) break;
  }
  return kept;
}

export function parseRssItems(xml: string, outlet: string, page: string): BreakingCandidate[] {
  const items: BreakingCandidate[] = [];
  for (const match of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const block = match[1];
    const title = tagText(block, 'title')[0] ?? '';
    const link = tagText(block, 'link')[0] || block.match(/<link\b[^>]*href=["']([^"']+)["']/i)?.[1] || '';
    const published = publishedInstant(tagText(block, 'pubDate')[0] || tagText(block, 'dc:date')[0] || '');
    if (!title || !published) continue;
    let url = '';
    try {
      url = new URL(link, page).toString();
    } catch {
      continue;
    }
    if (!allowedStoryUrl(url)) continue;
    const categories = [...tagText(block, 'category'), ...tagText(block, 'dc:subject')];
    items.push({ title, outlet, url, published, categories });
  }
  return items;
}

export function parseNwsAlerts(payload: unknown): BreakingCandidate[] {
  const features = payload && typeof payload === 'object' && Array.isArray((payload as { features?: unknown }).features)
    ? (payload as { features: unknown[] }).features
    : [];
  const items: BreakingCandidate[] = [];
  for (const feature of features) {
    if (!feature || typeof feature !== 'object') continue;
    const row = feature as { id?: unknown; properties?: Record<string, unknown> };
    const props = row.properties ?? {};
    const title = clean(String(props.headline || props.event || ''));
    const published = publishedInstant(String(props.sent || props.onset || props.effective || ''));
    const url = String(row.id || props.uri || props.id || '');
    if (!title || !published || !allowedStoryUrl(url)) continue;
    items.push({
      title,
      outlet: 'National Weather Service',
      url,
      published,
      severity: typeof props.severity === 'string' ? props.severity : '',
      event: typeof props.event === 'string' ? props.event : '',
    });
  }
  return items;
}
