/**
 * ERCOT public dashboard JSON. No API key. Parsing stays here so the page,
 * the homepage card, and the tests share one reading of the feed.
 */

export const ERCOT_PRC_URL = 'https://www.ercot.com/api/1/services/read/dashboards/daily-prc.json';
export const ERCOT_SUPPLY_URL = 'https://www.ercot.com/api/1/services/read/dashboards/supply-demand.json';
export const ERCOT_DASHBOARD_URL = 'https://www.ercot.com/gridmktinfo/dashboards';
export const GRID_FRESH_MS = 5 * 60 * 1000;
export const GRID_STALE_MS = 60 * 60 * 1000;

export type GridTone = 'ok' | 'watch' | 'alert' | 'missing';

export type GridCondition = {
  state: string;
  title: string;
  note: string;
  eeaLevel: number;
  label: string;
  tone: GridTone;
};

export type GridReport = {
  fetchedAt: string;
  lastUpdated: string;
  condition: GridCondition;
  reservesMw: number | null;
  demandMw: number | null;
  capacityMw: number | null;
  sourceHref: string;
  sourceLabel: string;
};

export type GridCard = {
  href: string;
  value: string;
  label: string;
  detail: string;
  title: string;
  tone: GridTone;
  alert: boolean;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value.replace(/,/g, '').trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

export function formatMw(value: number | null) {
  if (value == null) return '—';
  return `${Math.round(value).toLocaleString('en-US')} MW`;
}

export function conditionFromErcot(raw: unknown): GridCondition | null {
  const row = asRecord(raw);
  if (!row) return null;
  const title = asText(row.title) || asText(row.state);
  const state = asText(row.state).toLowerCase();
  const note = asText(row.condition_note);
  const eeaLevel = asNumber(row.eea_level) ?? 0;
  if (!title && !state) return null;

  if (eeaLevel >= 3 || /eea\s*3|energy emergency.*3/i.test(title)) {
    return { state: state || 'eea3', title: title || 'EEA Level 3', note, eeaLevel: Math.max(eeaLevel, 3), label: 'EEA 3', tone: 'alert' };
  }
  if (eeaLevel === 2 || /eea\s*2/i.test(title)) {
    return { state: state || 'eea2', title: title || 'EEA Level 2', note, eeaLevel: 2, label: 'EEA 2', tone: 'alert' };
  }
  if (eeaLevel === 1 || /eea\s*1/i.test(title)) {
    return { state: state || 'eea1', title: title || 'EEA Level 1', note, eeaLevel: 1, label: 'EEA 1', tone: 'alert' };
  }
  if (/conserv/i.test(state) || /conserv/i.test(title)) {
    return { state: state || 'conservation', title: title || 'Conservation', note, eeaLevel: 0, label: 'Conservation', tone: 'watch' };
  }
  if (state === 'normal' || /normal/i.test(title) || eeaLevel === 0) {
    return { state: state || 'normal', title: title || 'Normal Conditions', note, eeaLevel: 0, label: 'Normal', tone: 'ok' };
  }
  return { state: state || 'unknown', title: title || 'Grid status', note, eeaLevel, label: title || 'Check ERCOT', tone: 'watch' };
}

export function lastActualSupply(payload: unknown) {
  const root = asRecord(payload);
  const rows = Array.isArray(root?.data) ? root.data : [];
  let last: Record<string, unknown> | null = null;
  for (const item of rows) {
    const row = asRecord(item);
    if (!row) continue;
    if (asNumber(row.forecast) === 1) continue;
    if ((asNumber(row.demand) ?? 0) <= 0) continue;
    last = row;
  }
  if (!last) return { demandMw: null, capacityMw: null, timestamp: '' };
  return {
    demandMw: asNumber(last.demand),
    capacityMw: asNumber(last.capacity),
    timestamp: asText(last.timestamp),
  };
}

export function reportFromErcot(prcPayload: unknown, supplyPayload: unknown, fetchedAt: string): GridReport | null {
  const prc = asRecord(prcPayload);
  if (!prc) return null;
  const condition = conditionFromErcot(prc.current_condition);
  if (!condition) return null;
  const current = asRecord(prc.current_condition);
  const reservesMw = asNumber(current?.prc_value);
  const supply = lastActualSupply(supplyPayload);
  const lastUpdated = asText(prc.lastUpdated) || supply.timestamp || fetchedAt;
  return {
    fetchedAt,
    lastUpdated,
    condition,
    reservesMw,
    demandMw: supply.demandMw,
    capacityMw: supply.capacityMw,
    sourceHref: ERCOT_DASHBOARD_URL,
    sourceLabel: 'ERCOT grid dashboards',
  };
}

export function isGridReport(value: unknown): value is GridReport {
  const row = asRecord(value);
  if (!row) return false;
  const condition = asRecord(row.condition);
  return Boolean(
    typeof row.fetchedAt === 'string' &&
      typeof row.lastUpdated === 'string' &&
      condition &&
      typeof condition.label === 'string' &&
      typeof condition.title === 'string',
  );
}

export function isFreshGrid(report: GridReport, now = new Date()) {
  const at = Date.parse(report.fetchedAt);
  return Number.isFinite(at) && now.getTime() - at <= GRID_FRESH_MS;
}

export function isUsableGrid(report: GridReport, now = new Date()) {
  const at = Date.parse(report.fetchedAt);
  return Number.isFinite(at) && now.getTime() - at <= GRID_STALE_MS;
}

export function gridCard(report: GridReport | null): GridCard {
  if (!report) {
    return {
      href: '/grid',
      value: 'ERCOT',
      label: 'Grid',
      detail: 'Check status',
      title: 'Texas grid status from ERCOT',
      tone: 'missing',
      alert: false,
    };
  }
  const demand = report.demandMw != null ? formatMw(report.demandMw) : '';
  return {
    href: '/grid',
    value: report.condition.label,
    label: 'Grid',
    detail: demand ? `${demand} demand` : report.condition.title,
    title: `${report.condition.title}. ${report.condition.note}`.trim(),
    tone: report.condition.tone,
    alert: report.condition.tone === 'alert' || report.condition.tone === 'watch',
  };
}

export function gridAnswer(report: GridReport | null, stamp: string) {
  if (!report) {
    return `ERCOT’s public dashboard did not load for this check. This page does not invent a grid condition. Open the ERCOT dashboards for the current Texas grid status. Checked ${stamp}.`;
  }
  const demand = report.demandMw != null ? ` Demand is ${formatMw(report.demandMw)}` : '';
  const capacity = report.capacityMw != null ? ` against ${formatMw(report.capacityMw)} of available capacity` : '';
  const reserves = report.reservesMw != null ? ` Physical responsive reserves are ${formatMw(report.reservesMw)}.` : '';
  return `ERCOT lists the Texas grid as ${report.condition.title} as of ${report.lastUpdated}. ${report.condition.note}${demand}${capacity}.${reserves} Local outages are a separate question from the statewide grid. Checked ${stamp}.`;
}

export function gridFaqs(report: GridReport | null, stamp: string) {
  return [
    {
      q: 'What is the Texas power grid status right now?',
      a: report
        ? `ERCOT lists ${report.condition.title}. ${report.condition.note} Last ERCOT update: ${report.lastUpdated}.`
        : `The ERCOT dashboard did not load. Check ${ERCOT_DASHBOARD_URL} for the current condition.`,
    },
    {
      q: 'Does a normal ERCOT condition mean my street has power?',
      a: 'No. ERCOT reports the statewide Texas grid. A local outage can still happen on Bluebonnet, Oncor, Bastrop Power & Light, or another utility. Use that utility’s outage map.',
    },
    {
      q: 'Where do Bastrop County outages get reported?',
      a: 'Most of the county is Bluebonnet Electric Cooperative. Oncor also serves part of the county. Inside Bastrop city limits, Bastrop Power & Light handles city electric customers. Fayette Electric serves a small area.',
    },
    {
      q: 'How often does this page refresh?',
      a: `The page reads ERCOT’s public dashboard JSON and keeps a short edge cache of about five minutes. This reading was checked ${stamp}.`,
    },
  ];
}
