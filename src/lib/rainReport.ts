import { rainGaugeById, rainGauges, type RainGauge } from '../data/rainGauges.ts';

/** Hourly, at :17, after LCRA says the 15-minute files have landed. */
export const RAIN_CRON = '17 * * * *';
export const RAIN_KV_KEY = 'rain:county';
export const LCRA_SITES_URL = 'https://hydromet.lcra.org/api/GetDataForAllSites';
export const LCRA_CREDIT = 'https://hydromet.lcra.org/';

export type RainReading = {
  id: string;
  name: string;
  town: string;
  lat: number;
  lon: number;
  inCounty: boolean;
  hours24: number | null;
  days7: number | null;
  days30: number | null;
  month: number | null;
  year: number | null;
  observedAt: string;
};

export type RainReport = {
  fetchedAt: string;
  gauges: RainReading[];
  /** Mean 7-day total of gauges marked in the county. */
  countyWeek: number | null;
};

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

export function rainInches(value: unknown): number | null {
  if (value == null) return null;
  if (typeof value === 'string' && (!value.trim() || value.trim().toUpperCase() === 'NULL')) return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100) / 100;
}

export function formatInches(value: number | null) {
  if (value == null) return '—';
  return value.toFixed(2);
}

export function rainCardLabel(inches: number) {
  if (!Number.isFinite(inches) || inches < 0.005) return '0 in';
  return `${inches.toFixed(2)} in`;
}

function mean(values: number[]) {
  if (!values.length) return null;
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 100) / 100;
}

export function rainReportFromSites(rows: unknown[], fetchedAt: string): RainReport {
  const byId = new Map<string, Record<string, unknown>>();
  for (const item of rows) {
    const row = record(item);
    if (!row) continue;
    const id = String(row.siteNumber ?? '').trim();
    if (id) byId.set(id, row);
  }
  const gauges = rainGauges.flatMap((gauge) => {
    const row = byId.get(gauge.id);
    if (!row) return [];
    return [reading(gauge, row)];
  });
  return {
    fetchedAt,
    gauges,
    countyWeek: mean(gauges.filter((gauge) => gauge.inCounty && gauge.days7 != null).map((gauge) => gauge.days7 as number)),
  };
}

function reading(gauge: RainGauge, row: Record<string, unknown>): RainReading {
  return {
    id: gauge.id,
    name: gauge.name,
    town: gauge.town,
    lat: gauge.lat,
    lon: gauge.lon,
    inCounty: gauge.inCounty,
    hours24: rainInches(row.rainfall1Day),
    days7: rainInches(row.rainfall1Week),
    days30: rainInches(row.rainfall30Days),
    month: rainInches(row.rainfallMonth),
    year: rainInches(row.rainfallYear),
    observedAt: typeof row.dateTime === 'string' ? row.dateTime : '',
  };
}

export function isRainReport(value: unknown): value is RainReport {
  const row = record(value);
  return Boolean(row && typeof row.fetchedAt === 'string' && Array.isArray(row.gauges));
}

export function rainGauge(id: string) {
  return rainGaugeById.get(id);
}
