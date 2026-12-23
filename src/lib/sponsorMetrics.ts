/** First-party sponsor banner events. Counts only; no IP or personal data. */

import { isBotUserAgent } from './listingMetrics.ts';

export const sponsorImpressionMs = 1000;

export const sponsorPlacements = [
  'front-banner',
  'news-banner',
  'scores-banner',
  'event-banner',
  'weather-banner',
  'weekend-banner',
  'home-banner',
  'sky-sponsor',
  'homes-sponsor',
] as const;

export type SponsorPlacement =
  | (typeof sponsorPlacements)[number]
  | 'directory-wide'
  | 'directory-square'
  | `directory-category-${string}`
  | `directory-town-${string}`;
export type SponsorEventKind = 'impression' | 'click';

export type SponsorEvent = {
  id: string;
  name: string;
  placement: SponsorPlacement;
  path: string;
  kind: SponsorEventKind;
};

export type SponsorDay = {
  sponsor_id: string;
  sponsor_name: string;
  placement: string;
  page_path: string;
  day: string;
  impressions: number;
  clicks: number;
};

export type SponsorWindow = {
  impressions: number;
  clicks: number;
  ctr: string;
};

const placementSet = new Set<string>(sponsorPlacements);
const botAgent = /bot|crawl|spider|slurp|facebookexternalhit|preview|wget|curl|headless|lighthouse|pingdom|uptime|bytespider|gptbot|claudebot|amazonbot/i;

export function sponsorIdOk(id: string) {
  return /^[a-z0-9-]{1,64}$/.test(id);
}

export function sponsorPlacementOk(value: string): value is SponsorPlacement {
  if (placementSet.has(value)) return true;
  return (
    value === 'directory-wide' ||
    value === 'directory-square' ||
    /^directory-category-[a-z0-9-]{1,40}$/.test(value) ||
    /^directory-town-[a-z0-9-]{1,40}$/.test(value)
  );
}

export function sponsorPathOk(path: string) {
  return path.startsWith('/') && path.length <= 180 && !path.includes('//') && !/[\s?#]/.test(path);
}

export function sponsorName(value: string) {
  return value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
}

export function sponsorKind(value: string): SponsorEventKind | '' {
  if (value === 'click' || value === 'clicks') return 'click';
  if (value === 'impression' || value === 'impressions' || value === '') return 'impression';
  return '';
}

export function isSponsorBot(ua: string, webdriver = false) {
  if (webdriver) return true;
  const agent = ua.trim();
  if (!agent) return true;
  return isBotUserAgent(agent) || botAgent.test(agent);
}

export function parseSponsorEvent(input: {
  id?: string;
  name?: string;
  placement?: string;
  path?: string;
  kind?: string;
}): SponsorEvent | null {
  const id = String(input.id || '').trim();
  const placement = String(input.placement || '').trim();
  const path = String(input.path || '').trim() || '/';
  const kind = sponsorKind(String(input.kind || ''));
  if (!sponsorIdOk(id) || !sponsorPlacementOk(placement) || !sponsorPathOk(path) || !kind) return null;
  return { id, name: sponsorName(String(input.name || '')), placement, path, kind };
}

export function impressionReady(state: { inView: boolean; pageVisible: boolean; shownMs: number }) {
  return state.inView && state.pageVisible && state.shownMs >= sponsorImpressionMs;
}

export function impressionKey(id: string, placement: string, path: string) {
  return `${id}|${placement}|${path}`;
}

/** Sky and Homes rotate the run-of-site banners, so the older KV counter stays on home-banner. */
export function kvPlacementFor(placement: string) {
  if (placement === 'sky-sponsor' || placement === 'homes-sponsor' || placement === 'directory-wide' || placement === 'directory-square') return 'home-banner';
  return placement;
}

export function clickThroughRate(clicks: number, impressions: number) {
  if (!impressions) return '—';
  const value = Math.round((clicks / impressions) * 1000) / 10;
  return `${Number.isInteger(value) ? String(value) : value.toFixed(1)}%`;
}

export function addIsoDays(iso: string, days: number) {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function reportWindows(today: string) {
  return {
    today,
    last7: addIsoDays(today, -6),
    last30: addIsoDays(today, -29),
    monthStart: `${today.slice(0, 8)}01`,
  };
}

export function sumSponsorDays(rows: SponsorDay[], start?: string, end?: string): SponsorWindow {
  const impressions = rows.reduce((sum, row) => {
    if (start && row.day < start) return sum;
    if (end && row.day > end) return sum;
    return sum + (Number(row.impressions) || 0);
  }, 0);
  const clicks = rows.reduce((sum, row) => {
    if (start && row.day < start) return sum;
    if (end && row.day > end) return sum;
    return sum + (Number(row.clicks) || 0);
  }, 0);
  return { impressions, clicks, ctr: clickThroughRate(clicks, impressions) };
}

export function dailyTrend(rows: SponsorDay[], today: string, days = 30) {
  const start = addIsoDays(today, 1 - days);
  const byDay = new Map<string, { impressions: number; clicks: number }>();
  for (let i = 0; i < days; i += 1) {
    byDay.set(addIsoDays(start, i), { impressions: 0, clicks: 0 });
  }
  for (const row of rows) {
    const bucket = byDay.get(row.day);
    if (!bucket) continue;
    bucket.impressions += Number(row.impressions) || 0;
    bucket.clicks += Number(row.clicks) || 0;
  }
  return [...byDay.entries()].map(([day, counts]) => ({ day, ...counts }));
}

export function sponsorPayload(event: SponsorEvent) {
  return {
    id: event.id,
    name: event.name,
    placement: event.placement,
    path: event.path,
    kind: event.kind === 'click' ? 'clicks' : 'impressions',
  };
}
