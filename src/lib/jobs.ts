/**
 * Job board helpers for /jobs.
 * Display text comes from the snapshot fields. Empty pay and dates stay unlabeled.
 */

export const JOBS_PAGE_SIZE = 20;

export const JOBS_PAGE_DESCRIPTION =
  'Open roles that list a Bastrop County location, with pay only when the posting states it. Indeed and WorkInTexas are not included.';

export type JobRecord = {
  id: string;
  title: string;
  company: string;
  location_city: string;
  location_raw: string;
  employment_type: string;
  pay_type: string;
  pay_min: number | null;
  pay_max: number | null;
  pay_raw: string;
  pay_period: string;
  sector: string;
  government_level: string | null;
  seasonal: boolean;
  posted_date: string;
  source: string;
  source_url: string;
  alternate_urls: string[];
  description_snippet: string;
  employer_group: string;
  collected_at: string;
};

export type JobView = {
  id: string;
  title: string;
  company: string;
  city: string;
  location: string;
  type: string;
  payType: string;
  pay: string;
  sector: string;
  level: string;
  seasonal: boolean;
  posted: string;
  source: string;
  url: string;
  snippet: string;
  group: string;
  search?: string;
};

export type JobQuery = {
  q: string;
  city: string;
  sector: string;
  pay: string;
  seasonal: boolean;
  type: string;
  group: string;
  company: string;
  sort: 'newest' | 'relevance';
  page: number;
};

export type JobPage<T> = {
  page: number;
  pages: number;
  total: number;
  start: number;
  items: T[];
};

export type JobMetrics = {
  total: number;
  hourly: number;
  salary: number;
  payNotListed: number;
  dailyRateNotClassified: number;
  government: number;
  private: number;
  sectorUnknown: number;
  seasonal: number;
  groups: Record<string, number>;
  byCity: Record<string, number>;
  byEmployment: Record<string, number>;
};

const PAY_TYPES = new Set(['hourly', 'salary', 'unknown']);
const SECTORS = new Set(['government', 'private', 'unknown']);
const GROUPS = new Set(['spacex', 'boring_company', 'xai', 'tesla', 'x_corp']);
const EMPLOYMENT_ORDER = ['full-time', 'part-time', 'internship', 'temporary', 'seasonal', 'unknown'];

const EMPLOYMENT_LABELS: Record<string, string> = {
  'full-time': 'Full-time',
  'part-time': 'Part-time',
  internship: 'Internship',
  seasonal: 'Seasonal',
  temporary: 'Temporary',
  unknown: 'Type not listed',
};

const SECTOR_LABELS: Record<string, string> = {
  government: 'Government',
  private: 'Private',
  unknown: 'Sector not listed',
};

const LEVEL_LABELS: Record<string, string> = {
  school_district: 'School district',
  county: 'County',
  city: 'City',
  state: 'State',
  federal: 'Federal',
  other: 'Other government',
};

const GROUP_LABELS: Record<string, string> = {
  spacex: 'SpaceX',
  boring_company: 'The Boring Company',
  xai: 'xAI',
  tesla: 'Tesla',
  x_corp: 'X Corp',
};

const STRING_FIELDS = [
  'id',
  'title',
  'company',
  'location_city',
  'location_raw',
  'employment_type',
  'pay_type',
  'pay_raw',
  'pay_period',
  'sector',
  'posted_date',
  'source',
  'source_url',
  'description_snippet',
  'employer_group',
  'collected_at',
] as const;

export function assertJobRecords(value: unknown): JobRecord[] {
  if (!Array.isArray(value)) throw new Error('jobs.json must be an array of postings');
  return value.map((row, index) => assertJobRecord(row, index));
}

function assertJobRecord(value: unknown, index: number): JobRecord {
  if (!value || typeof value !== 'object') throw new Error(`jobs.json row ${index} is not an object`);
  const row = value as Record<string, unknown>;
  for (const key of STRING_FIELDS) {
    if (typeof row[key] !== 'string') throw new Error(`jobs.json row ${index} ${key} is not a string`);
  }
  if (typeof row.seasonal !== 'boolean') throw new Error(`jobs.json row ${index} seasonal is not boolean`);
  if (!(row.pay_min === null || typeof row.pay_min === 'number')) {
    throw new Error(`jobs.json row ${index} pay_min is not a number or null`);
  }
  if (!(row.pay_max === null || typeof row.pay_max === 'number')) {
    throw new Error(`jobs.json row ${index} pay_max is not a number or null`);
  }
  if (!(row.government_level === null || typeof row.government_level === 'string')) {
    throw new Error(`jobs.json row ${index} government_level is not a string or null`);
  }
  if (!Array.isArray(row.alternate_urls) || row.alternate_urls.some((url) => typeof url !== 'string')) {
    throw new Error(`jobs.json row ${index} alternate_urls is not a list of strings`);
  }
  return row as JobRecord;
}

export function toJobView(job: JobRecord): JobView {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    city: job.location_city,
    location: job.location_raw,
    type: job.employment_type,
    payType: job.pay_type,
    pay: normalizePayRaw(job.pay_raw),
    sector: job.sector,
    level: job.government_level ?? '',
    seasonal: job.seasonal === true,
    posted: job.posted_date,
    source: job.source,
    url: job.source_url,
    snippet: job.description_snippet,
    group: job.employer_group,
  };
}

export function normalizeJobView(value: unknown): JobView | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== 'string' || typeof row.title !== 'string' || typeof row.url !== 'string') return null;
  const text = (key: string) => (typeof row[key] === 'string' ? (row[key] as string) : '');
  return {
    id: row.id,
    title: row.title,
    company: text('company'),
    city: text('city'),
    location: text('location'),
    type: text('type'),
    payType: text('payType'),
    pay: normalizePayRaw(text('pay')),
    sector: text('sector'),
    level: text('level'),
    seasonal: row.seasonal === true,
    posted: text('posted'),
    source: text('source'),
    url: row.url,
    snippet: text('snippet'),
    group: text('group'),
  };
}

export function jobMetrics(jobs: JobRecord[]): JobMetrics {
  const metrics: JobMetrics = {
    total: jobs.length,
    hourly: 0,
    salary: 0,
    payNotListed: 0,
    dailyRateNotClassified: 0,
    government: 0,
    private: 0,
    sectorUnknown: 0,
    seasonal: 0,
    groups: {},
    byCity: {},
    byEmployment: {},
  };
  for (const job of jobs) {
    if (job.pay_type === 'hourly') metrics.hourly += 1;
    else if (job.pay_type === 'salary') metrics.salary += 1;
    else if (job.pay_type === 'unknown') metrics.payNotListed += 1;
    if (job.pay_type === 'unknown' && job.pay_period === 'day') metrics.dailyRateNotClassified += 1;
    if (job.sector === 'government') metrics.government += 1;
    else if (job.sector === 'private') metrics.private += 1;
    else if (job.sector === 'unknown') metrics.sectorUnknown += 1;
    if (job.seasonal === true) metrics.seasonal += 1;
    if (job.employer_group) metrics.groups[job.employer_group] = (metrics.groups[job.employer_group] ?? 0) + 1;
    if (job.location_city) metrics.byCity[job.location_city] = (metrics.byCity[job.location_city] ?? 0) + 1;
    const employment = job.employment_type || 'unknown';
    metrics.byEmployment[employment] = (metrics.byEmployment[employment] ?? 0) + 1;
  }
  return metrics;
}

export function snapshotCollectedAt(jobs: JobRecord[]): string {
  const stamps = [...new Set(jobs.map((job) => job.collected_at).filter(Boolean))].sort();
  return stamps.at(-1) ?? '';
}

export function formatCollectedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  const month = pick('month');
  const day = pick('day');
  const year = pick('year');
  const hour = pick('hour');
  const minute = pick('minute');
  if (!month || !day || !year || !hour || !minute) return iso;
  const period = pick('dayPeriod');
  const clock = period ? `${hour}:${minute} ${period}` : `${hour}:${minute}`;
  return `${month} ${day}, ${year}, ${clock} Central`;
}

export function formatPostedDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  const labelMonth = pick('month');
  const labelDay = pick('day');
  const labelYear = pick('year');
  if (!labelMonth || !labelDay || !labelYear) return '';
  return `${labelMonth} ${labelDay}, ${labelYear}`;
}

export function postedLabel(posted: string): string {
  const value = posted.trim();
  if (!value) return 'Posted date not listed';
  const formatted = formatPostedDate(value);
  return formatted ? `Posted ${formatted}` : `Posted ${value}`;
}

/** A collector glitch can store "$$15.00". The posting's dollar sign is one character. */
export function normalizePayRaw(pay: string): string {
  return pay.replace(/^\$\$/, '$');
}

export function payLabel(pay: string): string {
  const value = normalizePayRaw(pay).trim();
  return value || 'Pay not listed';
}

export function employmentLabel(type: string): string {
  if (Object.prototype.hasOwnProperty.call(EMPLOYMENT_LABELS, type)) return EMPLOYMENT_LABELS[type];
  const value = type.trim();
  return value || 'Type not listed';
}

export function sectorLabel(sector: string): string {
  if (Object.prototype.hasOwnProperty.call(SECTOR_LABELS, sector)) return SECTOR_LABELS[sector];
  const value = sector.trim();
  return value || 'Sector not listed';
}

export function levelLabel(level: string): string {
  const value = level.trim();
  if (!value) return '';
  return LEVEL_LABELS[value] ?? value;
}

export function groupLabel(group: string): string {
  return GROUP_LABELS[group] ?? group;
}

export function listsManyCities(location: string): boolean {
  return location.includes(';');
}

export function safeJobUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return url;
  } catch {
    return '';
  }
}

export function defaultJobQuery(): JobQuery {
  return {
    q: '',
    city: '',
    sector: '',
    pay: '',
    seasonal: false,
    type: '',
    group: '',
    company: '',
    sort: 'newest',
    page: 1,
  };
}

export function hasJobFilters(query: JobQuery): boolean {
  return Boolean(
    query.q.trim() || query.city || query.sector || query.pay || query.seasonal || query.type || query.group || query.company,
  );
}

export function parseJobQuery(params: URLSearchParams): JobQuery {
  const sector = params.get('sector') || '';
  const pay = params.get('pay') || '';
  const group = params.get('group') || '';
  const sort = params.get('sort') === 'relevance' ? 'relevance' : 'newest';
  const page = Number.parseInt(params.get('page') || '1', 10);
  return {
    q: (params.get('q') || '').trim().slice(0, 80),
    city: (params.get('city') || '').trim().slice(0, 80),
    sector: SECTORS.has(sector) ? sector : '',
    pay: PAY_TYPES.has(pay) ? pay : '',
    seasonal: params.get('seasonal') === '1',
    type: (params.get('type') || '').trim().slice(0, 40),
    group: GROUPS.has(group) ? group : '',
    company: (params.get('company') || '').trim().slice(0, 160),
    sort,
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 100000) : 1,
  };
}

export function jobQueryString(query: JobQuery): string {
  const params = new URLSearchParams();
  const q = query.q.trim();
  if (q) params.set('q', q);
  if (query.city) params.set('city', query.city);
  if (query.sector) params.set('sector', query.sector);
  if (query.pay) params.set('pay', query.pay);
  if (query.seasonal) params.set('seasonal', '1');
  if (query.type) params.set('type', query.type);
  if (query.group) params.set('group', query.group);
  if (query.company) params.set('company', query.company);
  if (query.sort === 'relevance') params.set('sort', 'relevance');
  if (query.page > 1) params.set('page', String(query.page));
  const search = params.toString();
  return search ? `?${search}` : '';
}

export function optionCounts(jobs: JobView[], key: (job: JobView) => string): { value: string; count: number }[] {
  const map = new Map<string, number>();
  for (const job of jobs) {
    const value = key(job).trim();
    if (!value) continue;
    map.set(value, (map.get(value) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

export function employmentOptions(jobs: JobView[]): { value: string; label: string; count: number }[] {
  const counts = new Map(optionCounts(jobs, (job) => job.type).map((item) => [item.value, item.count]));
  const ordered = EMPLOYMENT_ORDER.filter((value) => counts.has(value)).map((value) => ({
    value,
    label: employmentLabel(value),
    count: counts.get(value) ?? 0,
  }));
  for (const [value, count] of counts) {
    if (!EMPLOYMENT_ORDER.includes(value)) ordered.push({ value, label: employmentLabel(value), count });
  }
  return ordered;
}

export function sectorOptions(jobs: JobView[]): { value: string; label: string; count: number }[] {
  const counts = new Map(optionCounts(jobs, (job) => job.sector).map((item) => [item.value, item.count]));
  return ['government', 'private', 'unknown']
    .filter((value) => (counts.get(value) ?? 0) > 0)
    .map((value) => ({ value, label: sectorLabel(value), count: counts.get(value) ?? 0 }));
}

export function groupChoices(jobs: JobView[]): { id: string; label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const job of jobs) {
    if (!job.group) continue;
    counts.set(job.group, (counts.get(job.group) ?? 0) + 1);
  }
  const ids = ['spacex', 'boring_company', 'xai'];
  for (const id of ['tesla', 'x_corp']) {
    if ((counts.get(id) ?? 0) > 0) ids.push(id);
  }
  return ids.map((id) => ({ id, label: groupLabel(id), count: counts.get(id) ?? 0 }));
}

function haystack(job: JobView): string {
  if (job.search) return job.search;
  return [job.title, job.company, job.city, job.location, job.snippet, job.source, job.type, job.pay].join('\n').toLowerCase();
}

function searchTerms(q: string): string[] {
  return q.toLowerCase().split(/\s+/).filter(Boolean);
}

function relevanceScore(job: JobView, terms: string[]): number {
  if (!terms.length) return 0;
  const title = job.title.toLowerCase();
  const company = job.company.toLowerCase();
  const location = job.location.toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (title.includes(term)) score += 8;
    else if (company.includes(term)) score += 4;
    else if (location.includes(term)) score += 2;
    else score += 1;
  }
  if (terms.every((term) => title.includes(term))) score += 6;
  return score;
}

function compareNewest(a: JobView, b: JobView): number {
  const aDated = /^\d{4}-\d{2}-\d{2}$/.test(a.posted);
  const bDated = /^\d{4}-\d{2}-\d{2}$/.test(b.posted);
  if (aDated && bDated && a.posted !== b.posted) return a.posted < b.posted ? 1 : -1;
  if (aDated !== bDated) return aDated ? -1 : 1;
  const title = a.title.localeCompare(b.title);
  if (title) return title;
  return a.id.localeCompare(b.id);
}

export function filterJobs(jobs: JobView[], query: JobQuery): JobView[] {
  const terms = searchTerms(query.q);
  const matched = jobs.filter((job) => {
    if (query.city && job.city !== query.city) return false;
    if (query.sector && job.sector !== query.sector) return false;
    if (query.pay && job.payType !== query.pay) return false;
    if (query.seasonal && job.seasonal !== true) return false;
    if (query.type && job.type !== query.type) return false;
    if (query.group && job.group !== query.group) return false;
    if (query.company && job.company !== query.company) return false;
    if (terms.length && !terms.every((term) => haystack(job).includes(term))) return false;
    return true;
  });
  if (query.sort === 'relevance' && terms.length) {
    matched.sort((a, b) => relevanceScore(b, terms) - relevanceScore(a, terms) || compareNewest(a, b));
  } else {
    matched.sort(compareNewest);
  }
  return matched;
}

export function paginate<T>(items: T[], page: number, size = JOBS_PAGE_SIZE): JobPage<T> {
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, page || 1), pages);
  const start = (current - 1) * size;
  return { page: current, pages, total, start, items: items.slice(start, start + size) };
}

export function resultsSummary(page: JobPage<unknown>): string {
  if (page.total === 0) return 'No jobs match.';
  const noun = page.total === 1 ? 'job' : 'jobs';
  if (page.pages === 1) return `${page.total.toLocaleString('en-US')} ${noun}`;
  const from = page.start + 1;
  const to = page.start + page.items.length;
  return `Showing ${from.toLocaleString('en-US')}–${to.toLocaleString('en-US')} of ${page.total.toLocaleString('en-US')} ${noun}`;
}

export function pageWindow(current: number, pages: number): number[] {
  const width = 5;
  const end = Math.min(pages, Math.max(current + 2, width));
  const start = Math.max(1, end - width + 1);
  const last = Math.min(pages, start + width - 1);
  const numbers: number[] = [];
  for (let page = start; page <= last; page += 1) numbers.push(page);
  return numbers;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function badge(label: string, kind: string): string {
  return `<li class="job-badge is-${kind}">${escapeHtml(label)}</li>`;
}

export function jobCardHtml(job: JobView): string {
  const pay = payLabel(job.pay);
  const payClass = pay === 'Pay not listed' ? 'job-pay is-unlisted' : 'job-pay';
  const badges = [
    badge(sectorLabel(job.sector), job.sector === 'government' ? 'gov' : job.sector === 'private' ? 'private' : 'sector'),
    levelLabel(job.level) ? badge(levelLabel(job.level), 'level') : '',
    badge(employmentLabel(job.type), 'type'),
    job.seasonal && job.type !== 'seasonal' ? badge('Seasonal', 'seasonal') : '',
    listsManyCities(job.location) ? badge('More than one city', 'multi') : '',
  ].join('');
  const snippet = job.snippet.trim()
    ? `<p class="job-snippet">${escapeHtml(job.snippet.trim())}</p>`
    : '';
  const href = safeJobUrl(job.url);
  const action = href
    ? `<a class="button job-apply" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">View posting<span class="sr">: ${escapeHtml(job.title)} at ${escapeHtml(job.company)}</span></a>`
    : '<p class="job-apply is-missing">Posting link not listed</p>';
  return `<article class="job-card" id="job-${escapeHtml(job.id)}" data-job="${escapeHtml(job.id)}">
  <div class="job-card-main">
    <h2>${escapeHtml(job.title)}</h2>
    <p class="job-company">${escapeHtml(job.company)}</p>
    <p class="job-location">${escapeHtml(job.location.trim() || 'Location not listed')}</p>
    <p class="${payClass}">${escapeHtml(pay)}</p>
    <ul class="job-badges">${badges}</ul>
    <p class="job-posted">${escapeHtml(postedLabel(job.posted))}</p>
    <p class="job-source">${escapeHtml(job.source.trim() ? `Source: ${job.source.trim()}` : 'Source not listed')}</p>
    ${snippet}
  </div>
  ${action}
</article>`;
}
