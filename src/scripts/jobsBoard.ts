import {
  JOBS_PAGE_SIZE,
  filterJobs,
  hasJobFilters,
  jobCardHtml,
  jobQueryString,
  normalizeJobView,
  pageWindow,
  paginate,
  parseJobQuery,
  resultsSummary,
  type JobQuery,
  type JobView,
} from '../lib/jobs';

const ENDPOINT = '/data/jobs.json';

function indexJobs(jobs: JobView[]): JobView[] {
  return jobs.map((job) => ({
    ...job,
    search: [job.title, job.company, job.city, job.location, job.snippet, job.source, job.type, job.pay].join('\n').toLowerCase(),
  }));
}

function pressed(element: Element, on: boolean) {
  element.setAttribute('aria-pressed', on ? 'true' : 'false');
}

export function mountJobsBoard(root: ParentNode = document) {
  const page = root.querySelector('[data-jobs-page]');
  if (!(page instanceof HTMLElement)) return;
  const form = page.querySelector('[data-jobs-form]');
  const search = page.querySelector('#jobs-q');
  const list = page.querySelector('[data-jobs-list]');
  const count = page.querySelector('[data-jobs-count]');
  const pager = page.querySelector('[data-jobs-pager]');
  const pagerNums = page.querySelector('[data-pager-nums]');
  const pagerStatus = page.querySelector('[data-pager-status]');
  const clear = page.querySelector('[data-jobs-clear]');
  const sortHint = page.querySelector('[data-sort-hint]');
  const errorNote = page.querySelector('[data-jobs-error]');
  if (!(form instanceof HTMLFormElement) || !(search instanceof HTMLInputElement) || !(list instanceof HTMLElement)) return;
  if (!(count instanceof HTMLElement) || !(pager instanceof HTMLElement) || !(pagerNums instanceof HTMLElement)) return;
  if (!(pagerStatus instanceof HTMLElement) || !(clear instanceof HTMLButtonElement)) return;

  let jobs: JobView[] = [];
  let ready = false;
  let query = parseJobQuery(new URLSearchParams(window.location.search));
  let timer = 0;

  const dirtyQuery = () => hasJobFilters(query) || query.page > 1 || query.sort !== 'newest';

  function syncUrl(mode: 'push' | 'replace' | 'none') {
    if (mode === 'none') return;
    const url = `/jobs${jobQueryString(query)}`;
    if (mode === 'push') history.pushState({ jobs: true }, '', url);
    else history.replaceState({ jobs: true }, '', url);
  }

  function syncControls() {
    if (document.activeElement !== search) search.value = query.q;
    const city = form.querySelector('[data-filter="city"]');
    const sector = form.querySelector('[data-filter="sector"]');
    const pay = form.querySelector('[data-filter="pay"]');
    const type = form.querySelector('[data-filter="type"]');
    const company = form.querySelector('[data-filter="company"]');
    const sort = form.querySelector('[data-filter="sort"]');
    const seasonal = form.querySelector('[data-filter="seasonal"]');
    if (city instanceof HTMLSelectElement) city.value = query.city;
    if (sector instanceof HTMLSelectElement) sector.value = query.sector;
    if (pay instanceof HTMLSelectElement) pay.value = query.pay;
    if (type instanceof HTMLSelectElement) type.value = query.type;
    if (company instanceof HTMLSelectElement) company.value = [...company.options].some((option) => option.value === query.company) ? query.company : '';
    if (sort instanceof HTMLSelectElement) sort.value = query.sort;
    if (seasonal instanceof HTMLInputElement) seasonal.checked = query.seasonal;
    for (const chip of page.querySelectorAll('[data-group]')) {
      pressed(chip, (chip.getAttribute('data-group') || '') === query.group);
    }
    for (const stat of page.querySelectorAll('[data-metric]')) {
      const metric = stat.getAttribute('data-metric');
      const on =
        metric === 'total'
          ? !hasJobFilters(query)
          : metric === 'hourly'
            ? query.pay === 'hourly'
            : metric === 'salary'
              ? query.pay === 'salary'
              : metric === 'unknown'
                ? query.pay === 'unknown'
                : metric === 'government'
                  ? query.sector === 'government'
                  : metric === 'private'
                    ? query.sector === 'private'
                    : metric === 'seasonal'
                      ? query.seasonal
                      : false;
      pressed(stat, on);
    }
    clear.hidden = !hasJobFilters(query);
    if (sortHint instanceof HTMLElement) sortHint.hidden = !(query.sort === 'relevance' && !query.q.trim());
  }

  function paint(replaceList: boolean, scroll: boolean) {
    const filtered = filterJobs(jobs, query);
    const paged = paginate(filtered, query.page, JOBS_PAGE_SIZE);
    if (paged.page !== query.page) query = { ...query, page: paged.page };
    if (replaceList) {
      list.innerHTML = paged.total
        ? paged.items.map((job) => jobCardHtml(job)).join('')
        : '<p class="jobs-empty">No jobs match those filters.</p>';
      document.documentElement.classList.remove('jobs-query');
      list.hidden = false;
    }
    count.textContent = resultsSummary(paged);
    pager.hidden = paged.pages < 2;
    const prev = pager.querySelector('[data-page="prev"]');
    const next = pager.querySelector('[data-page="next"]');
    if (prev instanceof HTMLButtonElement) prev.disabled = paged.page <= 1;
    if (next instanceof HTMLButtonElement) next.disabled = paged.page >= paged.pages;
    pagerStatus.textContent = `Page ${paged.page} of ${paged.pages}`;
    pagerNums.replaceChildren();
    for (const number of pageWindow(paged.page, paged.pages)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.page = String(number);
      button.textContent = String(number);
      if (number === paged.page) button.setAttribute('aria-current', 'page');
      pagerNums.append(button);
    }
    syncControls();
    if (scroll) {
      const target = document.getElementById('jobs-results');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function apply(mode: 'push' | 'replace', scroll = false) {
    syncUrl(mode);
    syncControls();
    if (!ready) {
      document.documentElement.classList.add('jobs-query');
      return;
    }
    paint(true, scroll);
  }

  search.addEventListener('input', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      query = { ...query, q: search.value.slice(0, 80), page: 1 };
      apply('replace');
    }, 120);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    window.clearTimeout(timer);
    query = { ...query, q: search.value.slice(0, 80), page: 1 };
    apply('push');
  });

  form.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement || target instanceof HTMLInputElement)) return;
    const key = target.dataset.filter;
    if (!key) return;
    if (key === 'city' && target instanceof HTMLSelectElement) query = { ...query, city: target.value, page: 1 };
    else if (key === 'sector' && target instanceof HTMLSelectElement) query = { ...query, sector: target.value, page: 1 };
    else if (key === 'pay' && target instanceof HTMLSelectElement) query = { ...query, pay: target.value, page: 1 };
    else if (key === 'type' && target instanceof HTMLSelectElement) query = { ...query, type: target.value, page: 1 };
    else if (key === 'company' && target instanceof HTMLSelectElement) query = { ...query, company: target.value, group: '', page: 1 };
    else if (key === 'sort' && target instanceof HTMLSelectElement) {
      query = { ...query, sort: target.value === 'relevance' ? 'relevance' : 'newest', page: 1 };
    } else if (key === 'seasonal' && target instanceof HTMLInputElement) {
      query = { ...query, seasonal: target.checked, page: 1 };
    } else return;
    apply('push');
  });

  page.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const chip = target.closest('[data-group]');
    if (chip && page.contains(chip)) {
      event.preventDefault();
      query = { ...query, group: chip.getAttribute('data-group') || '', company: '', page: 1 };
      apply('push');
      return;
    }
    const stat = target.closest('[data-metric]');
    if (stat && page.contains(stat)) {
      const metric = stat.getAttribute('data-metric');
      if (metric === 'total') query = { ...query, q: '', city: '', sector: '', pay: '', seasonal: false, type: '', group: '', company: '', page: 1 };
      else if (metric === 'hourly' || metric === 'salary' || metric === 'unknown') {
        query = { ...query, pay: query.pay === metric ? '' : metric, page: 1 };
      } else if (metric === 'government' || metric === 'private') {
        query = { ...query, sector: query.sector === metric ? '' : metric, page: 1 };
      } else if (metric === 'seasonal') query = { ...query, seasonal: !query.seasonal, page: 1 };
      else return;
      if (metric === 'total') search.value = '';
      apply('push');
      return;
    }
    if (target === clear || clear.contains(target)) {
      query = { ...query, q: '', city: '', sector: '', pay: '', seasonal: false, type: '', group: '', company: '', page: 1 };
      search.value = '';
      apply('push');
      return;
    }
    const button = target.closest('[data-page]');
    if (!(button instanceof HTMLButtonElement) || !pager.contains(button) || button.disabled) return;
    const kind = button.dataset.page;
    if (kind === 'prev') query = { ...query, page: query.page - 1 };
    else if (kind === 'next') query = { ...query, page: query.page + 1 };
    else query = { ...query, page: Number(kind) || 1 };
    apply('push', true);
  });

  window.addEventListener('popstate', () => {
    query = parseJobQuery(new URLSearchParams(window.location.search));
    if (!ready) {
      syncControls();
      return;
    }
    paint(true, false);
  });

  syncControls();

  const endpoint = page.dataset.jobsEndpoint || ENDPOINT;
  fetch(endpoint)
    .then((response) => {
      if (!response.ok) throw new Error(`Job list responded ${response.status}`);
      return response.json();
    })
    .then((payload: unknown) => {
      const rows = payload && typeof payload === 'object' && Array.isArray((payload as { jobs?: unknown }).jobs)
        ? (payload as { jobs: unknown[] }).jobs
        : null;
      if (!rows) throw new Error('Job list was empty');
      const views: JobView[] = [];
      for (const row of rows) {
        const view = normalizeJobView(row);
        if (view) views.push(view);
      }
      if (views.length !== rows.length) throw new Error('Job list had a row missing a title or link');
      jobs = indexJobs(views);
      ready = true;
      paint(dirtyQuery(), false);
    })
    .catch(() => {
      document.documentElement.classList.remove('jobs-query');
      list.hidden = false;
      if (errorNote instanceof HTMLElement) {
        errorNote.hidden = false;
        errorNote.textContent = 'The full job list did not load, so search and filters are unavailable. The newest postings are still listed below.';
      }
    });
}
