import { isBlockedSource } from './blockedSources.ts';

/** Pure selection for the Texas breaking box. No network. */

/** A story older than this is not immediate, even if the edge cache still has it. */
export const BREAKING_WINDOW_MS = 2 * 60 * 60 * 1000;
/** Edge and browser cache for the box. Short enough that a story cannot outlive the window. */
export const BREAKING_CACHE_SECONDS = 10 * 60;
export const BREAKING_LIMIT = 4;

export const BREAKING_USER_AGENT = 'Bastropia/1.0 (+https://bastropia.com; contact: howdy@bastropia.com)';

/** Outlets Steve has not approved, plus the site we never pull. */
/** Tegna stations Steve has not approved. Community Impact and Smithville Texas News are in blockedSources. */
const blockedHosts = ['kvue.com', 'khou.com', 'wfaa.com', 'kens5.com'];

/**
 * Tune the box here. A headline or category has to match one of these,
 * unless the item comes from a feed marked as a dedicated breaking feed.
 * Generic news, sports, opinion, features, and business items do not qualify.
 */
export const BREAKING_SIGNALS = [
  'breaking',
  'developing',
  'just in',
  'live updates',
  'live update',
  'amber alert',
  'silver alert',
  'blue alert',
  'evacuate',
  'evacuated',
  'evacuation',
  'evacuations',
  'shelter in place',
  'tornado warning',
  'flash flood warning',
  'severe thunderstorm warning',
  'active shooter',
  'shots fired',
  'lockdown',
  'major crash',
  'wildfire',
  'road closed',
  'roads closed',
  'highway closed',
  'freeway closed',
  'interstate closed',
] as const;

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
  /** When the alert ends. The box still drops it after two hours. */
  expires?: string;
  /** The source feed is a dedicated breaking or alerts feed. */
  breakingFeed?: boolean;
};

export type BreakingStory = {
  title: string;
  outlet: string;
  url: string;
  published: string;
};

const namedEntities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function fromEntityCode(code: number) {
  if (!Number.isInteger(code) || code < 32 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return '';
  return String.fromCodePoint(code);
}

/** RSS titles often arrive as &#039; or &amp;. Decode before the headline is shown or matched. */
export function decodeFeedText(value: string) {
  let text = value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  for (let pass = 0; pass < 2; pass += 1) {
    text = text
      .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => fromEntityCode(parseInt(hex, 16)))
      .replace(/&#(\d+);/g, (_, num: string) => fromEntityCode(Number(num)))
      .replace(/&([a-z]+);/gi, (match, name: string) => namedEntities[name.toLowerCase()] ?? match);
  }
  return text;
}

function clean(value: string) {
  return decodeFeedText(value).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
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
  if (isBlockedSource({ href: url })) return false;
  return !blockedHosts.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
}

const signalPattern = new RegExp(
  BREAKING_SIGNALS.map((phrase) => `\\b${phrase.replace(/\s+/g, '\\s+')}\\b`).join('|'),
  'i',
);

/** Headlines say "closes SH 71" or "I-45 was shut down" as often as "highway closed". */
const roadWord = 'road|roads|highway|highways|freeway|freeways|interstate|interstates|sh\\s*-?\\d+|us\\s*-?\\d+|fm\\s*-?\\d+|i-\\d+';
const roadClosed = new RegExp(
  `\\b(?:${roadWord})\\b[^.]{0,48}\\b(?:clos(?:e|ed|es|ing)|shut(?:s|ting)?(?:\\s+down)?)\\b|\\b(?:clos(?:e|ed|es|ing)|shut(?:s|ting)?(?:\\s+down)?)\\b[^.]{0,48}\\b(?:${roadWord})\\b`,
  'i',
);

const routineDesk = /\b(?:sports?|opinion|op-ed|editorial|business|feature|features)\b/i;

function matchesSignal(text: string) {
  return signalPattern.test(text) || roadClosed.test(text);
}

export function isBreakingCandidate(item: BreakingCandidate) {
  if (/featured fugitive/i.test(item.title) && !/\b(alert)\b/i.test(item.title)) return false;
  const title = item.title || '';
  const categories = (item.categories ?? []).join(' ');
  const routine = routineDesk.test(categories) || routineDesk.test(title);
  if (routine && !/^\s*breaking\b/i.test(title)) return false;
  if (item.breakingFeed) return true;
  const hay = `${title} ${item.event || ''} ${categories}`;
  return matchesSignal(hay);
}

function plainHeadline(title: string) {
  return title.replace(/^\s*(?:live coverage|breaking|update)\s*[:|]\s*/i, '').trim();
}

function tokens(title: string) {
  return plainHeadline(title)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !stopWords.has(word));
}

function samePlaceEvent(left: string, right: string) {
  const county = (title: string) => title.match(/\b([a-z]+(?:\s+[a-z]+)?\s+county)\b/i)?.[1].toLowerCase() ?? '';
  const place = county(left);
  if (!place || place !== county(right)) return false;
  const violent = /\b(shot|shooting|killed|hostage|barricade|deputy|deputies|officer|officers)\b/i;
  return violent.test(left) && violent.test(right);
}

/** Same story across outlets: enough shared words relative to the shorter headline. */
export function sameStory(left: string, right: string) {
  const a = new Set(tokens(left));
  const b = new Set(tokens(right));
  if (!a.size || !b.size) return false;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  const overlap = shared / Math.min(a.size, b.size);
  return (shared >= 3 && overlap >= 0.6) || samePlaceEvent(left, right);
}

export function selectBreaking(items: BreakingCandidate[], now = Date.now()): BreakingStory[] {
  const qualifying = items.filter((item) => {
    if (!item.title || !allowedStoryUrl(item.url) || !isBreakingCandidate(item)) return false;
    const at = Date.parse(item.published);
    if (!Number.isFinite(at) || at > now) return false;
    return now - at <= BREAKING_WINDOW_MS;
  });
  const sorted = [...qualifying].sort((a, b) => Date.parse(b.published) - Date.parse(a.published));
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
      expires: publishedInstant(String(props.ends || props.expires || '')) || undefined,
    });
  }
  return items;
}
