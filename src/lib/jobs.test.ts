import assert from 'node:assert/strict';
import test from 'node:test';
import metricsFile from '../data/jobs-metrics.json' with { type: 'json' };
import {
  JOBS_PAGE_DESCRIPTION,
  defaultJobQuery,
  escapeHtml,
  filterJobs,
  formatCollectedAt,
  jobCardHtml,
  jobMetrics,
  jobQueryString,
  normalizePayRaw,
  paginate,
  parseJobQuery,
  payLabel,
  postedLabel,
  safeJobUrl,
  toJobView,
} from './jobs.ts';
import { jobRecords, jobViews } from './jobsData.ts';

const metrics = jobMetrics(jobRecords);
const views = jobViews();

test('the page description stays in the search snippet range', () => {
  assert.ok(JOBS_PAGE_DESCRIPTION.length >= 50);
  assert.ok(JOBS_PAGE_DESCRIPTION.length <= 160);
});

test('snapshot metrics match the collected metrics file', () => {
  assert.equal(metrics.total, metricsFile.total_jobs);
  assert.equal(metrics.hourly, metricsFile.pay.hourly);
  assert.equal(metrics.salary, metricsFile.pay.salary);
  assert.equal(metrics.payNotListed, metricsFile.pay.unknown);
  assert.equal(metrics.dailyRateNotClassified, metricsFile.pay.daily_rate_not_classified);
  assert.equal(metrics.government, metricsFile.sector.government);
  assert.equal(metrics.private, metricsFile.sector.private);
  assert.equal(metrics.sectorUnknown, metricsFile.sector.unknown);
  assert.equal(metrics.seasonal, metricsFile.seasonal);
  assert.equal(
    jobRecords.filter((job) => job.government_level === 'other').length,
    metricsFile.by_government_level.other ?? 0,
  );
  assert.equal(metrics.groups.spacex ?? 0, metricsFile.employer_groups.spacex);
  assert.equal(metrics.groups.boring_company ?? 0, metricsFile.employer_groups.boring_company);
  assert.equal(metrics.groups.xai ?? 0, metricsFile.employer_groups.xai);
  assert.equal(metrics.groups.tesla ?? 0, metricsFile.employer_groups.tesla);
  assert.equal(metrics.groups.x_corp ?? 0, metricsFile.employer_groups.x_corp);
  assert.deepEqual(metrics.byCity, metricsFile.by_city);
  assert.deepEqual(metrics.byEmployment, metricsFile.by_employment_type);
  assert.equal(metrics.hourly + metrics.salary + metrics.payNotListed, metrics.total);
  assert.equal(metrics.government + metrics.private + metrics.sectorUnknown, metrics.total);
});

test('every posting keeps its source link and does not invent pay', () => {
  assert.ok(jobRecords.length > 0);
  for (const job of jobRecords) {
    assert.equal(safeJobUrl(job.source_url), job.source_url, job.id);
    assert.equal(job.collected_at, metricsFile.generated_at, job.id);
    const card = jobCardHtml(toJobView(job));
    const payLine = card.match(/<p class="job-pay[^"]*">([^<]*)<\/p>/);
    assert.ok(payLine, job.id);
    assert.ok(card.includes(`href="${escapeHtml(job.source_url)}"`), job.id);
    assert.ok(card.includes('target="_blank"'), job.id);
    if (job.pay_raw.trim()) assert.equal(payLine[1], escapeHtml(normalizePayRaw(job.pay_raw).trim()));
    else {
      assert.equal(payLabel(job.pay_raw), 'Pay not listed');
      assert.equal(payLine[1], 'Pay not listed');
    }
    if (job.posted_date.trim()) assert.ok(card.includes(postedLabel(job.posted_date)), job.id);
    else assert.ok(card.includes('Posted date not listed'), job.id);
    assert.ok(card.includes(`<p class="job-location">${escapeHtml(job.location_raw)}</p>`), job.id);
  }
});

test('multi-city postings keep the full location line', () => {
  for (const job of views) {
    if (!job.location.includes(';')) continue;
    const card = jobCardHtml(job);
    const locationHtml = escapeHtml(job.location);
    assert.ok(card.includes(`<p class="job-location">${locationHtml}</p>`), job.id);
    assert.ok(card.includes('More than one city'), job.id);
    assert.equal(card.replace(locationHtml, '').includes('Bastrop only'), false, job.id);
  }
});

test('newest sort puts dated postings ahead of missing dates', () => {
  const sorted = filterJobs(views, defaultJobQuery());
  let missing = false;
  for (const job of sorted) {
    const dated = /^\d{4}-\d{2}-\d{2}$/.test(job.posted);
    if (!dated) missing = true;
    else assert.equal(missing, false, job.id);
  }
});

test('search and filters use only recorded fields', () => {
  const recorded = (job) =>
    [job.title, job.company, job.city, job.location, job.snippet, job.source, job.type, job.pay].join('\n').toLowerCase();
  const word = (job) => `${job.title} ${job.company}`.match(/[A-Za-z]{4,}/)?.[0] ?? '';
  const sample = views.find((job) => word(job));
  assert.ok(sample);
  const term = word(sample);
  const found = filterJobs(views, { ...defaultJobQuery(), q: term });
  assert.ok(found.some((job) => job.id === sample.id));
  assert.ok(found.every((job) => recorded(job).includes(term.toLowerCase())));
  const hourly = filterJobs(views, { ...defaultJobQuery(), pay: 'hourly' });
  assert.equal(hourly.length, metrics.hourly);
  assert.ok(hourly.every((job) => job.payType === 'hourly'));
  const seasonal = filterJobs(views, { ...defaultJobQuery(), seasonal: true });
  assert.equal(seasonal.length, metrics.seasonal);
  assert.ok(seasonal.every((job) => job.seasonal));
  for (const [city, count] of Object.entries(metrics.byCity)) {
    const filtered = filterJobs(views, { ...defaultJobQuery(), city });
    assert.equal(filtered.length, count, city);
    assert.ok(filtered.every((job) => job.city === city));
  }
  for (const group of ['spacex', 'boring_company', 'xai', 'tesla', 'x_corp']) {
    const filtered = filterJobs(views, { ...defaultJobQuery(), group });
    assert.equal(filtered.length, metrics.groups[group] ?? 0, group);
    assert.ok(filtered.every((job) => job.group === group));
  }
});

test('query strings round-trip and drop empty filters', () => {
  const parsed = parseJobQuery(new URLSearchParams('q=nurse&city=Elgin&sector=government&pay=hourly&seasonal=1&type=full-time&group=spacex&sort=relevance&page=3'));
  assert.equal(jobQueryString(parsed), '?q=nurse&city=Elgin&sector=government&pay=hourly&seasonal=1&type=full-time&group=spacex&sort=relevance&page=3');
  assert.equal(jobQueryString(defaultJobQuery()), '');
  assert.equal(parseJobQuery(new URLSearchParams('pay=weekly&group=nope&page=0')).pay, '');
  assert.equal(parseJobQuery(new URLSearchParams('page=0')).page, 1);
});

test('a doubled leading dollar sign displays as one', () => {
  assert.equal(normalizePayRaw('$$15.00 per hour'), '$15.00 per hour');
  assert.equal(payLabel('$$15.00 per hour'), '$15.00 per hour');
  assert.equal(normalizePayRaw('$15.00 per hour'), '$15.00 per hour');
  const card = jobCardHtml({
    id: 'pay',
    title: 'Example',
    company: 'Example',
    city: 'Bastrop',
    location: 'Bastrop, TX',
    type: 'part-time',
    payType: 'hourly',
    pay: '$$15.00 per hour',
    sector: 'private',
    level: '',
    seasonal: false,
    posted: '',
    source: 'Example',
    url: 'https://example.com/job',
    snippet: '',
    group: '',
  });
  assert.ok(card.includes('$15.00 per hour'));
  assert.equal(card.includes('$$'), false);
  for (const job of jobRecords) {
    if (job.title !== 'Guest Activities Host / Resort Concierge') continue;
    assert.equal(job.pay_raw.startsWith('$$'), false, job.id);
  }
});

test('xAI snippets skip founder boilerplate and a public college stays government', () => {
  const founderBoilerplate = /^\s*(?:SpaceX|SpaceXSI) was founded\b/;
  for (const job of jobRecords) {
    if (job.employer_group !== 'xai' && job.company.trim().toLowerCase() !== 'xai') continue;
    assert.equal(founderBoilerplate.test(job.description_snippet), false, job.id);
    const start = job.description_snippet.trim().slice(0, 40);
    if (start) assert.ok(jobCardHtml(toJobView(job)).includes(escapeHtml(start)), job.id);
  }
  for (const job of jobRecords) {
    if (job.company !== 'Austin Community College') continue;
    assert.equal(job.sector, 'government', job.id);
    assert.equal(job.government_level, 'other', job.id);
  }
});

test('cards escape posting text', () => {
  const card = jobCardHtml({
    id: 'x',
    title: '<img alt="x">',
    company: 'A & B',
    city: 'Bastrop',
    location: 'Bastrop, TX',
    type: 'unknown',
    payType: 'unknown',
    pay: '',
    sector: 'private',
    level: '',
    seasonal: false,
    posted: '',
    source: 'Example',
    url: 'https://example.com/jobs?a=1&b=2',
    snippet: '',
    group: '',
  });
  assert.equal(card.includes('<img'), false);
  assert.ok(card.includes('&lt;img'));
  assert.ok(card.includes('A &amp; B'));
  assert.ok(card.includes('href="https://example.com/jobs?a=1&amp;b=2"'));
  assert.ok(card.includes('Pay not listed'));
  assert.ok(card.includes('Posted date not listed'));
});

function centralCollectionLabel(iso) {
  const date = new Date(iso);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).formatToParts(date);
  const pick = (type) => parts.find((part) => part.type === type)?.value ?? '';
  const period = pick('dayPeriod');
  const clock = period ? `${pick('hour')}:${pick('minute')} ${period}` : `${pick('hour')}:${pick('minute')}`;
  return `${pick('month')} ${pick('day')}, ${pick('year')}, ${clock} Central`;
}

test('the snapshot clock is the Central collection time', () => {
  assert.equal(formatCollectedAt('2026-07-04T18:05:00Z'), 'July 4, 2026, 1:05 PM Central');
  assert.equal(Number.isNaN(new Date(metricsFile.generated_at).getTime()), false);
  assert.equal(formatCollectedAt(metricsFile.generated_at), centralCollectionLabel(metricsFile.generated_at));
});

test('pagination stays inside the result list', () => {
  const page = paginate(views, 99, 20);
  assert.equal(page.page, Math.ceil(views.length / 20));
  assert.equal(page.items.length > 0, true);
  assert.equal(paginate([], 4, 20).items.length, 0);
});
