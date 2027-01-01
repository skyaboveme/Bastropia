/**
 * Map Google Analytics Data API reports onto the public viewership page.
 * Pure helpers so node:test can cover labels, dates, and fallback copy.
 */
import {
  analyticsGroups,
  topPages,
  trafficSources,
  viewershipGroups,
  type ViewershipBars,
  type ViewershipGroup,
} from '../data/viewership.ts';

export const GA_ALL_TIME_START = '2026-11-04';
/** This GA4 property reports dates in Pacific time. */
export const GA_PROPERTY_TZ = 'America/Los_Angeles';
export const BASTROP_TOWNS = ['Bastrop', 'Smithville', 'Elgin', 'Cedar Creek', 'Camp Swift'] as const;

export type GaRow = {
  dimensionValues?: { value?: string }[];
  metricValues?: { value?: string }[];
};

export type GaReport = {
  rows?: GaRow[];
  totals?: GaRow[];
};

export type ViewershipFaq = { q: string; a: string };

export type ViewershipSnapshot = {
  live: boolean;
  asOfLabel: string;
  analyticsGroups: ViewershipGroup[];
  trafficSources: ViewershipBars;
  topPages: ViewershipBars;
  website: ViewershipGroup;
  townLine: string;
  realtimeUsers: number | null;
  faqs: ViewershipFaq[];
  summary: string;
};

const PAGE_LABELS: Record<string, string> = {
  '/': 'Homepage',
  '/events': 'Bastrop County Events Calendar',
  '/directory': 'Find a local business',
  '/news': 'News',
  '/weather': 'Weather',
  '/jobs': 'Bastrop County jobs',
  '/gas': 'Gas prices',
  '/movies': 'Movies',
  '/scores': 'Scores',
  '/now': 'Right now',
  '/this-weekend': 'WeekEnd',
  '/guides': 'Guides',
  '/about': 'About',
  '/viewership': 'Viewership',
  '/newsletter': 'Newsletter',
};

const MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];

export function counted(value: number) {
  return value.toLocaleString('en-US');
}

export function gaCalendarDay(now: Date, timeZone = GA_PROPERTY_TZ) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function addIsoDays(iso: string, days: number) {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

export function formatGaDate(iso: string) {
  const [year, month, day] = iso.split('-').map(Number);
  const label = MONTHS[(month ?? 1) - 1] ?? '';
  return `${label} ${day}, ${year}`;
}

export function formatChicagoAsOf(now: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h12',
  }).formatToParts(now);
  const bag: Record<string, string> = {};
  for (const part of parts) bag[part.type] = part.value;
  const month = (bag.month ?? '').replace(/\.$/, '');
  const monthLabel = month.length <= 3 && !['May', 'Jun', 'Jul'].includes(month) ? `${month}.` : month === 'Jun' ? 'June' : month === 'Jul' ? 'July' : month;
  const dayPeriod = (bag.dayPeriod ?? '').toLowerCase() === 'pm' ? 'p.m.' : 'a.m.';
  return `${monthLabel} ${bag.day}, ${bag.year}, ${bag.hour}:${bag.minute} ${dayPeriod} CT`;
}

export function metricNumber(report: GaReport | undefined, index = 0) {
  const row = report?.totals?.[0] ?? report?.rows?.[0];
  const raw = row?.metricValues?.[index]?.value;
  const value = Number(raw);
  return Number.isFinite(value) ? value : 0;
}

export function normalizePagePath(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '(not set)') return '';
  let path = trimmed.split('?')[0]?.split('#')[0] ?? '';
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return path || '/';
}

export function pageLabel(path: string, titles: Record<string, string> = {}) {
  if (titles[path]) return titles[path]!;
  if (PAGE_LABELS[path]) return PAGE_LABELS[path]!;
  const news = path.match(/^\/news\/([^/]+)$/);
  if (news) return news[1]!.replace(/-/g, ' ');
  return path;
}

export function aggregatePageRows(report: GaReport | undefined) {
  const totals = new Map<string, number>();
  for (const row of report?.rows ?? []) {
    const path = normalizePagePath(row.dimensionValues?.[0]?.value ?? '');
    if (!path) continue;
    const views = Number(row.metricValues?.[0]?.value);
    if (!Number.isFinite(views) || views <= 0) continue;
    totals.set(path, (totals.get(path) ?? 0) + views);
  }
  return [...totals.entries()]
    .map(([path, value]) => ({ path, value }))
    .sort((a, b) => b.value - a.value || a.path.localeCompare(b.path));
}

export function channelRows(report: GaReport | undefined) {
  return (report?.rows ?? [])
    .map((row) => ({
      label: (row.dimensionValues?.[0]?.value ?? '').trim() || 'Unassigned',
      value: Number(row.metricValues?.[0]?.value) || 0,
    }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
}

export function townCounts(report: GaReport | undefined) {
  const wanted = new Map(BASTROP_TOWNS.map((name) => [name.toLowerCase(), name]));
  const counts = Object.fromEntries(BASTROP_TOWNS.map((name) => [name, 0])) as Record<(typeof BASTROP_TOWNS)[number], number>;
  for (const row of report?.rows ?? []) {
    const city = (row.dimensionValues?.[0]?.value ?? '').trim();
    const match = wanted.get(city.toLowerCase());
    if (!match) continue;
    counts[match] += Number(row.metricValues?.[0]?.value) || 0;
  }
  return counts;
}

function websiteFallback() {
  return viewershipGroups.find((group) => group.name === 'Website') ?? viewershipGroups[0]!;
}

export function staticTownLine() {
  return 'Bastrop 202, Smithville 35, Elgin 38, Cedar Creek 32, Camp Swift 12. Town counts are approximate.';
}

export const staticViewershipFaqs: ViewershipFaq[] = [
  {
    q: 'How many people used the Bastropia website?',
    a: 'From Nov. 4, 2026 through Jan. 1, 2027, as of 9:04 a.m. CT on Jan. 1, Google Analytics recorded 21,340 page views, 11,983 sessions, 10,843 users, and 55,514 events. In the last 30 days, Dec. 2 through Dec. 31, 2026, the site had 15,337 page views, 9,298 sessions, 8,636 users, and 2,075 engaged sessions.',
  },
  {
    q: 'How many Bastropia visitors came from Texas and from Bastrop County towns?',
    a: 'In the last 30 days, Dec. 2 through Dec. 31, 2026, 3,383 visitors came from Texas, accounting for 4,012 visits. The five Bastrop County towns had 319 visitors in total: Bastrop 202, Smithville 35, Elgin 38, Cedar Creek 32, and Camp Swift 12. Those town counts are approximate.',
  },
  {
    q: 'Where do Bastropia visits come from?',
    a: 'In the last 30 days, Dec. 2 through Dec. 31, 2026, sessions were Direct 6,268, Email 1,266, Organic Social 1,114, Paid Social 280, AI Assistant 136, Organic Search 132, Unassigned 64, Referral 36, Paid Search 6, and Organic Video 1.',
  },
  {
    q: 'Which Bastropia pages were viewed most?',
    a: 'In the last 30 days, Dec. 2 through Dec. 31, 2026, the most-viewed pages were the homepage (1,744 page views), /events (1,488), the Cole Gregory fundraiser story (244), /news (222), /directory (216), the Whataburger comeback story (195), /newsletter (174), and the SH 71 overpasses story (168).',
  },
  {
    q: 'How many people subscribe to the Bastropia newsletter?',
    a: 'As of Jan. 1, 2027, 9:04 a.m. CT, Kit reported 480 newsletter subscribers. The Jan. 1 email went to 480 recipients; 93 opened it, a 19.38% open rate, and the click rate was 6.88%. You can join at https://bastropia.com/newsletter.',
  },
  {
    q: 'What are the Bastropia YouTube and Facebook figures?',
    a: 'As of Jan. 1, 2027, the public YouTube channel @Bastropia showed 26 subscribers and 102 videos. Lifetime YouTube Studio figures for Nov. 10 to Dec. 31, 2026 are about 2,700 views (Studio shows 2.7K) and 16.5 hours of watch time. In the last 28 days, Dec. 4 to Dec. 31, the channel had 2.4K views and 12.8 hours of watch time. The Facebook Page "Bastropia" had 394 followers as of Jan. 1, 2027. In the last 30 days, Dec. 2 to Dec. 31, 2026, Meta Business Suite reported 109.8K views, 58,618 viewers, 1.3K content interactions, 871 link clicks, and 334 follows. Meta now reports Views and Viewers instead of impressions and reach. In the last 28 days, Dec. 4 to Dec. 31, the page had 108,971 views, of which 96,482 were organic and 12,489 came from ads. You can subscribe at https://www.youtube.com/@Bastropia?sub_confirmation=1 and follow the Facebook Page at https://www.facebook.com/bastropia.',
  },
];

/** Shared social close for the fallback summary and the live GA summary. */
export const socialViewershipSummary =
  'The newsletter had 480 subscribers on Jan. 1. YouTube had 26 subscribers and 102 videos on Jan. 1. YouTube lifetime figures from Nov. 10 to Dec. 31 are about 2,700 views and 16.5 hours of watch time. Facebook had 394 followers on Jan. 1. In the last 30 days, Dec. 2 to Dec. 31, the Facebook Page had 109.8K views, 58,618 viewers, 871 link clicks, 1.3K content interactions, and 334 follows. Some Facebook views in the last 28 days came from ads.';

export const staticViewershipSummary =
  `Bastropia viewership, checked Jan. 1, 2027: Google Analytics recorded 21,340 page views from Nov. 4, 2026 through Jan. 1, 2027, as of 9:04 a.m. CT that day, and 15,337 page views, 9,298 sessions, 8,636 users, and 2,075 engaged sessions in the last 30 days, Dec. 2 through Dec. 31, 2026. In that same 30-day window, 3,383 visitors came from Texas and 319 came from Bastrop, Smithville, Elgin, Cedar Creek, and Camp Swift. Direct traffic led with 6,268 sessions, and the homepage was the most-viewed page with 1,744 page views. ${socialViewershipSummary}`;

export function staticViewershipSnapshot(): ViewershipSnapshot {
  return {
    live: false,
    asOfLabel: '',
    analyticsGroups,
    trafficSources,
    topPages,
    website: websiteFallback(),
    townLine: staticTownLine(),
    realtimeUsers: null,
    faqs: staticViewershipFaqs,
    summary: staticViewershipSummary,
  };
}

function listPairs(rows: { label: string; value: number }[], unit: string) {
  return rows.map((row) => `${row.label} ${counted(row.value)} ${unit}`).join(', ');
}

function pageFaqBit(row: { label: string; href?: string; value: number }) {
  const name = row.href === '/' ? 'the homepage' : row.href || row.label;
  return `${name} (${counted(row.value)} page views)`;
}

export function liveViewershipCopy(snapshot: Omit<ViewershipSnapshot, 'faqs' | 'summary'> & { faqs?: ViewershipFaq[]; summary?: string }) {
  const allTime = snapshot.analyticsGroups[0]!;
  const last30 = snapshot.analyticsGroups[1]!;
  const website = snapshot.website;
  const sources = snapshot.trafficSources.rows;
  const pages = snapshot.topPages.rows;
  const texas = website.stats[1];
  const towns = website.stats[2];
  const faqs: ViewershipFaq[] = [
    {
      q: 'How many people used the Bastropia website?',
      a: `${allTime.period}. Google Analytics recorded ${allTime.stats[0]?.value} page views, ${allTime.stats[1]?.value} sessions, ${allTime.stats[2]?.value} users, and ${allTime.stats[3]?.value} events. ${last30.period}: ${last30.stats[0]?.value} page views, ${last30.stats[1]?.value} sessions, ${last30.stats[2]?.value} users, and ${last30.stats[3]?.value} engaged sessions.`,
    },
    {
      q: 'How many Bastropia visitors came from Texas and from Bastrop County towns?',
      a: `${website.period}. ${texas?.value} ${texas?.label}. ${towns?.value} ${towns?.label}: ${snapshot.townLine}`,
    },
    {
      q: 'Where do Bastropia visits come from?',
      a: `${snapshot.trafficSources.period}. Sessions were ${listPairs(sources, 'sessions')}.`,
    },
    {
      q: 'Which Bastropia pages were viewed most?',
      a: `${snapshot.topPages.period}. The most-viewed pages were ${pages.map(pageFaqBit).join(', ')}.`,
    },
    staticViewershipFaqs[4]!,
    staticViewershipFaqs[5]!,
  ];
  const leadSource = sources[0];
  const leadPage = pages[0];
  const summary = [
    `Bastropia viewership, ${snapshot.asOfLabel}.`,
    `Google Analytics recorded ${allTime.stats[0]?.value} page views from Nov. 4, 2026 through the all-time window, and ${last30.stats[0]?.value} page views, ${last30.stats[1]?.value} sessions, ${last30.stats[2]?.value} users, and ${last30.stats[3]?.value} engaged sessions in the last 30 days.`,
    `${texas?.value} visitors came from Texas, and ${towns?.value} came from Bastrop, Smithville, Elgin, Cedar Creek, and Camp Swift.`,
    leadSource ? `${leadSource.label} traffic led with ${counted(leadSource.value)} sessions` : '',
    leadPage ? `${leadPage.href || leadPage.label} was the most-viewed page with ${counted(leadPage.value)} page views.` : '',
    socialViewershipSummary,
  ]
    .filter(Boolean)
    .join(' ');
  return { faqs, summary };
}

export function buildLiveSnapshot(input: {
  now: Date;
  allTime: GaReport;
  last30: GaReport;
  channels: GaReport;
  pages: GaReport;
  texas: GaReport;
  towns: GaReport;
  titles?: Record<string, string>;
  realtimeUsers?: number | null;
}): ViewershipSnapshot {
  const today = gaCalendarDay(input.now);
  const yesterday = addIsoDays(today, -1);
  const last30Start = addIsoDays(today, -30);
  const asOf = formatChicagoAsOf(input.now);
  const asOfBit = `As of ${asOf}`;

  const allTimeGroup: ViewershipGroup = {
    name: 'Google Analytics',
    period: `All time, ${formatGaDate(GA_ALL_TIME_START)} through ${formatGaDate(today)}, Google Analytics. ${asOfBit}.`,
    stats: [
      { value: counted(metricNumber(input.allTime, 0)), label: 'page views' },
      { value: counted(metricNumber(input.allTime, 1)), label: 'sessions' },
      { value: counted(metricNumber(input.allTime, 2)), label: 'users' },
      { value: counted(metricNumber(input.allTime, 3)), label: 'events' },
    ],
  };
  const last30Group: ViewershipGroup = {
    name: 'Google Analytics',
    period: `Last 30 days, ${formatGaDate(last30Start)} through ${formatGaDate(yesterday)}, Google Analytics. ${asOfBit}.`,
    stats: [
      { value: counted(metricNumber(input.last30, 0)), label: 'page views' },
      { value: counted(metricNumber(input.last30, 1)), label: 'sessions' },
      { value: counted(metricNumber(input.last30, 2)), label: 'users' },
      { value: counted(metricNumber(input.last30, 3)), label: 'engaged sessions' },
    ],
  };

  const sources = channelRows(input.channels);
  const pageRows = aggregatePageRows(input.pages)
    .slice(0, 8)
    .map((row) => ({
      label: pageLabel(row.path, input.titles),
      value: row.value,
      href: row.path,
      detail: row.path,
    }));

  const texasUsers = metricNumber(input.texas, 0);
  const texasSessions = metricNumber(input.texas, 1);
  const towns = townCounts(input.towns);
  const townTotal = BASTROP_TOWNS.reduce((sum, name) => sum + towns[name], 0);
  const townLine = `${BASTROP_TOWNS.map((name) => `${name} ${counted(towns[name])}`).join(', ')}. Town counts are approximate.`;

  const website: ViewershipGroup = {
    name: 'Website',
    period: `Last 30 days, ${formatGaDate(last30Start)} through ${formatGaDate(yesterday)}, Google Analytics. ${asOfBit}.`,
    stats: [
      { value: counted(metricNumber(input.last30, 3)), label: 'engaged sessions' },
      { value: counted(texasUsers), label: `visitors from Texas (${counted(texasSessions)} visits)` },
      {
        value: counted(townTotal),
        label: 'visitors from Bastrop, Smithville, Elgin, Cedar Creek, and Camp Swift',
      },
    ],
  };

  const snapshot: ViewershipSnapshot = {
    live: true,
    asOfLabel: asOfBit,
    analyticsGroups: [allTimeGroup, last30Group],
    trafficSources: {
      name: 'Where visits come from',
      period: `Sessions in the last 30 days, ${formatGaDate(last30Start)} through ${formatGaDate(yesterday)}, Google Analytics. ${asOfBit}.`,
      unit: 'sessions',
      rows: sources,
    },
    topPages: {
      name: 'Most-viewed pages',
      period: `Page views in the last 30 days, ${formatGaDate(last30Start)} through ${formatGaDate(yesterday)}, Google Analytics. ${asOfBit}.`,
      unit: 'page views',
      rows: pageRows,
    },
    website,
    townLine,
    realtimeUsers: input.realtimeUsers ?? null,
    faqs: [],
    summary: '',
  };
  const copy = liveViewershipCopy(snapshot);
  snapshot.faqs = copy.faqs;
  snapshot.summary = copy.summary;
  return snapshot;
}

export function gaDateRanges(now: Date) {
  const today = gaCalendarDay(now);
  const yesterday = addIsoDays(today, -1);
  return {
    today,
    yesterday,
    last30Start: addIsoDays(today, -30),
    allTime: { startDate: GA_ALL_TIME_START, endDate: today },
    last30: { startDate: '30daysAgo', endDate: 'yesterday' },
  };
}
