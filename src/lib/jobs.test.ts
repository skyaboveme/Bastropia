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
  assert.equal(metrics.total, 1480);
  assert.equal(metrics.hourly, 56);
  assert.equal(metrics.salary, 45);
  assert.equal(metrics.payNotListed, 1379);
  assert.equal(metrics.seasonal, 8);
  assert.equal(metrics.government, 219);
  assert.equal(metrics.private, 1261);
  assert.equal(
    jobRecords.filter((job) => job.government_level === 'other').length,
    metricsFile.by_government_level.other,
  );
  assert.equal(metricsFile.by_government_level.other, 7);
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
  const xai = filterJobs(views, { ...defaultJobQuery(), group: 'xai' });
  assert.equal(xai.length, metricsFile.employer_groups.xai);
  for (const job of xai) {
    assert.ok(job.location.includes(';'), job.location);
    assert.ok(job.location.includes('Bastrop'), job.location);
    const card = jobCardHtml(job);
    assert.ok(card.includes(job.location), job.location);
    assert.ok(card.includes('More than one city'));
    assert.equal(card.includes('Bastrop only'), false);
  }
  const boring = filterJobs(views, { ...defaultJobQuery(), group: 'boring_company' });
  assert.equal(boring.length, metricsFile.employer_groups.boring_company);
  assert.ok(boring.some((job) => job.location.includes(';')));
});

test('newest sort puts dated postings ahead of missing dates', () => {
  const sorted = filterJobs(views, defaultJobQuery());
  let missing = false;
  for (const job of sorted) {
    const dated = /^\d{4}-\d{2}-\d{2}$/.test(job.posted);
    if (!dated) missing = true;
    else assert.equal(missing, false, job.id);
  }
  assert.equal(missing, true);
});

test('search and filters use only recorded fields', () => {
  const hyperloop = filterJobs(views, { ...defaultJobQuery(), q: 'hyperloop' });
  assert.ok(hyperloop.length >= 1);
  assert.ok(hyperloop.every((job) => `${job.title} ${job.snippet}`.toLowerCase().includes('hyperloop')));
  const hourly = filterJobs(views, { ...defaultJobQuery(), pay: 'hourly' });
  assert.equal(hourly.length, metrics.hourly);
  const seasonal = filterJobs(views, { ...defaultJobQuery(), seasonal: true });
  assert.equal(seasonal.length, metrics.seasonal);
  const elgin = filterJobs(views, { ...defaultJobQuery(), city: 'Elgin' });
  assert.equal(elgin.length, metrics.byCity.Elgin);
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
  const hyatt = jobRecords.find((job) => job.title === 'Guest Activities Host / Resort Concierge');
  assert.ok(hyatt);
  assert.equal(hyatt.pay_raw, '$15.00 per hour');
  assert.equal(hyatt.pay_type, 'hourly');
  assert.equal(jobRecords.some((job) => job.pay_raw.startsWith('$$')), false);
});

test('xAI cards start at the role text and ACC is a public college', () => {
  const support = jobRecords.find((job) => job.id === '99efed99fed3f531');
  const tam = jobRecords.find((job) => job.id === '312e95a428859f4b');
  assert.ok(support && tam);
  assert.equal(
    support.description_snippet,
    'We are seeking empathetic and dynamic X Money Support Agent to join our fast-paced, customer-centric Payments team at SpaceXSI. In this role, you will be the voice of our brand, resolving customer inquiries with professionalism and care across voice, chat, and email channels.',
  );
  assert.equal(
    tam.description_snippet,
    'Our terrestrial compute infrastructure team delivers high-performance GPU/CPU clusters and related systems to support demanding customer workloads. We are looking for a Technical Account Manager (TAM) / Solutions Architect (Technical Lead) to own the technical success of these deployments.',
  );
  for (const job of [support, tam]) {
    assert.equal(job.description_snippet.startsWith('SpaceX was founded'), false);
    assert.ok(jobCardHtml(toJobView(job)).includes(job.description_snippet.slice(0, 40)));
  }
  const college = jobRecords.filter((job) => job.company === 'Austin Community College');
  assert.equal(college.length, 2);
  for (const job of college) {
    assert.equal(job.sector, 'government');
    assert.equal(job.government_level, 'other');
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

test('the snapshot clock is the Central collection time', () => {
  assert.equal(formatCollectedAt(metricsFile.generated_at), 'November 29, 2026, 1:13 PM Central');
});

test('pagination stays inside the result list', () => {
  const page = paginate(views, 99, 20);
  assert.equal(page.page, Math.ceil(views.length / 20));
  assert.equal(page.items.length > 0, true);
  assert.equal(paginate([], 4, 20).items.length, 0);
});
