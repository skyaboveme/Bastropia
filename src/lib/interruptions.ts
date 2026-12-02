import { eventKey, formatMedium, formatTime } from './time.ts';

const headers = { 'user-agent': 'BastropiaBot/1.0 (+https://bastropia.com)', accept: 'text/html,application/json' };

export type SchoolState = 'closed' | 'delayed' | 'normal' | 'unknown';

export type SchoolDay = {
  name: string;
  short: string;
  href: string;
  status: SchoolState;
  label: string;
  note: string;
  /** When this reading was taken. Empty when the check failed and nothing was saved. */
  checkedAt: string;
  /** True when the live check failed and this line repeats an earlier reading. */
  fromMemory: boolean;
};

const districts: { name: string; short: string; href: string }[] = [
  { name: 'Bastrop ISD', short: 'Bastrop', href: 'https://www.bisdtx.org/' },
  { name: 'Elgin ISD', short: 'Elgin', href: 'https://www.elginisd.net/' },
  { name: 'Smithville ISD', short: 'Smithville', href: 'https://www.smithvilleisd.org/' },
  { name: 'McDade ISD', short: 'McDade', href: 'https://www.mcdadeisd.com/' },
];

const labels: Record<SchoolState, string> = {
  closed: 'Closed',
  delayed: 'Delayed',
  normal: 'Normal day',
  unknown: 'Not posted',
};

/** A Finalsite calendar id uses midnight Central (05:00 or 06:00 UTC) as the date. */
export function schoolNotesFromHtml(html: string, today: string) {
  const notes: { status: 'closed' | 'delayed'; note: string }[] = [];
  const pattern =
    /(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}:\d{2}Z_(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}:\d{2}Z[\s\S]{0,800}?fsTitle[^>]*>([^<]+)/gi;
  for (const match of html.matchAll(pattern)) {
    const start = match[1];
    const end = match[2];
    const title = match[3].replace(/\s+/g, ' ').trim();
    if (!title || today < start || today >= end) continue;
    if (/closed|no school|holiday/i.test(title)) notes.push({ status: 'closed', note: title });
    else if (/delay|late start|early release|early dismissal/i.test(title)) notes.push({ status: 'delayed', note: title });
  }
  const plain = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
  if (/schools? (are|will be) closed today|closed for students today/i.test(plain) && !notes.some((item) => item.status === 'closed')) {
    notes.push({ status: 'closed', note: 'The district page says schools are closed today.' });
  }
  if (/\b(2-hour delay|two-hour delay|delayed opening) today\b/i.test(plain) && !notes.some((item) => item.status === 'delayed')) {
    notes.push({ status: 'delayed', note: 'The district page says a delay today.' });
  }
  return notes;
}

function dayFromNotes(district: (typeof districts)[number], notes: { status: 'closed' | 'delayed'; note: string }[]): SchoolDay {
  const closed = notes.filter((item) => item.status === 'closed');
  const delayed = notes.filter((item) => item.status === 'delayed');
  const hit = closed[0] ?? delayed[0];
  const status: SchoolState = hit?.status ?? 'normal';
  return {
    ...district,
    status,
    label: labels[status],
    note: hit?.note ?? 'No closing or delay is posted on the district homepage.',
    checkedAt: '',
    fromMemory: false,
  };
}

type SavedSchool = { status: SchoolState; label: string; note: string; checkedAt: string };

/** A saved reading is not today's status. The card says the live check failed and keeps the earlier note. */
export function rememberedSchool(
  district: (typeof districts)[number],
  saved: SavedSchool,
): SchoolDay {
  return {
    ...district,
    status: saved.status,
    label: 'Live check failed',
    note: `Last reading, ${memoryStamp(saved.checkedAt)}: ${saved.note}`,
    checkedAt: saved.checkedAt,
    fromMemory: true,
  };
}

function memoryStamp(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${formatTime(date)} CT on ${formatMedium(date)}`;
}

async function schoolStore() {
  try {
    const { sessionKv } = await import('./sessionKv.ts');
    return sessionKv();
  } catch {
    return undefined;
  }
}

async function readSaved(short: string): Promise<SavedSchool | null> {
  const kv = await schoolStore();
  if (!kv) return null;
  try {
    const raw = await kv.get(`school:status:${short}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSchool;
    if (!parsed?.checkedAt || !parsed.status || parsed.status === 'unknown') return null;
    return parsed;
  } catch {
    return null;
  }
}

async function writeSaved(day: SchoolDay) {
  if (day.status === 'unknown' || !day.checkedAt) return;
  const kv = await schoolStore();
  if (!kv) return;
  try {
    await kv.put(
      `school:status:${day.short}`,
      JSON.stringify({ status: day.status, label: day.label, note: day.note, checkedAt: day.checkedAt }),
      { expirationTtl: 60 * 60 * 24 * 14 },
    );
  } catch {
    /* A missed save still leaves the live reading on the page. */
  }
}

async function readDistrict(district: (typeof districts)[number], today: string): Promise<SchoolDay> {
  let html = '';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(district.href, { headers, signal: AbortSignal.timeout(6000) });
      if (!response.ok) throw new Error(String(response.status));
      html = await response.text();
      break;
    } catch {
      html = '';
    }
  }
  if (html) {
    const day: SchoolDay = {
      ...dayFromNotes(district, schoolNotesFromHtml(html, today)),
      checkedAt: new Date().toISOString(),
      fromMemory: false,
    };
    await writeSaved(day);
    return day;
  }
  const saved = await readSaved(district.short);
  if (saved) return rememberedSchool(district, saved);
  return {
    ...district,
    status: 'unknown',
    label: labels.unknown,
    note: 'The district homepage did not load, and there is no earlier reading.',
    checkedAt: '',
    fromMemory: false,
  };
}

export async function getSchoolDays(now = new Date()): Promise<SchoolDay[]> {
  const today = eventKey(now);
  return Promise.all(districts.map((district) => readDistrict(district, today)));
}

export function schoolSummary(days: SchoolDay[]) {
  const closed = days.filter((day) => day.status === 'closed');
  const delayed = days.filter((day) => day.status === 'delayed');
  const picked = closed.length ? closed : delayed;
  if (!picked.length) {
    const quiet = days.every((day) => day.status === 'normal' && !day.fromMemory);
    const missing = days.some((day) => day.status === 'unknown');
    return {
      label: quiet ? 'Normal day' : 'Check districts',
      detail: quiet ? `${days.length} districts` : missing ? 'Page did not load' : 'Last reading',
      href: '/schools',
    };
  }
  const label = closed.length ? (closed.length > 1 ? `${closed.length} closed` : 'Closed') : delayed.length > 1 ? `${delayed.length} delayed` : 'Delayed';
  return { label, detail: picked.map((day) => day.short).join(', '), href: '/schools' };
}

export async function getPower() {
  const root = 'https://outage.bluebonnetelectric.coop';
  const href = 'https://www.bluebonnet.coop/outages';
  const [summaryResponse, listResponse] = await Promise.all([
    fetch(`${root}/data/outageSummary.json`, { headers, signal: AbortSignal.timeout(6000) }),
    fetch(`${root}/data/outages.json`, { headers, signal: AbortSignal.timeout(6000) }),
  ]);
  if (!summaryResponse.ok || !listResponse.ok) throw new Error('power');
  const summary = (await summaryResponse.json()) as { customersOutNow?: number };
  const list = (await listResponse.json()) as unknown[];
  const outages = Array.isArray(list) ? list.length : 0;
  const customers = Number(summary.customersOutNow) || 0;
  if (outages === 0 && customers === 0) return { label: 'None reported', detail: 'Bluebonnet', href };
  if (outages > 0) return { label: outages === 1 ? '1 outage' : `${outages} outages`, detail: 'Bluebonnet', href };
  return { label: customers === 1 ? '1 customer' : `${customers} customers`, detail: 'Bluebonnet', href };
}
