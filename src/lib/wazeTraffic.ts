import { TZ, chicagoParts } from './time.ts';

/**
 * One Alerts & Jams query for Bastrop County.
 * The actor schema caps maxAlerts and maxJams at 100, and its default memory is 128 MB.
 * Actor start is billed once per GB with a one-event minimum, so 128 MB is the cheap setting.
 *
 * Cron `0 0,10-23 * * *` fires every hour from 10:00 through 00:00 UTC (15 times).
 * The job skips unless the America/Chicago hour is 5 through 18, which is 14 paid runs
 * a day in both CST and CDT. A fixed UTC window would shift an hour when the clocks change.
 */
export const WAZERUN_ACTOR = 'sian.agency~waze-traffic-scraper';
export const WAZERUN_MEMORY_MB = 128;
export const WAZERUN_TIMEOUT_SECS = 90;
export const WAZERUN_CRON = '0 0,10-23 * * *';
export const WAZERUN_KV_KEY = 'waze:county';
export const WAZERUN_MAX = 100;

/** Bastrop County. North of 30.35 is Travis County (Pflugerville and Austin). */
export const WAZERUN_BOX = { south: 29.95, north: 30.35, west: -97.65, east: -96.95 } as const;

export function inWazeCounty(lat: number, lon: number) {
  return lat >= WAZERUN_BOX.south && lat <= WAZERUN_BOX.north && lon >= WAZERUN_BOX.west && lon <= WAZERUN_BOX.east;
}

/** A slowdown counts only when the whole line stays inside the county box. */
export function jamInWazeCounty(jam: WazeJam) {
  return jam.line.length > 0 && jam.line.every(([lat, lon]) => inWazeCounty(lat, lon));
}

export const wazeInput = {
  operation: 'alertsAndJams',
  bottomLeft: `${WAZERUN_BOX.south},${WAZERUN_BOX.west}`,
  topRight: `${WAZERUN_BOX.north},${WAZERUN_BOX.east}`,
  maxAlerts: WAZERUN_MAX,
  maxJams: WAZERUN_MAX,
} as const;

export type WazeAlert = {
  type: string;
  subtype: string;
  street: string;
  lat: number;
  lon: number;
  reportedAt: string;
  reliability: number | null;
};

export type WazeJam = {
  street: string;
  speedKmh: number | null;
  delaySeconds: number | null;
  line: [number, number][];
  level: number | null;
};

export type WazeSnapshot = {
  fetchedAt: string;
  alerts: WazeAlert[];
  jams: WazeJam[];
};

export function wazeRunUrl() {
  const url = new URL(`https://api.apify.com/v2/acts/${WAZERUN_ACTOR}/run-sync-get-dataset-items`);
  url.searchParams.set('timeout', String(WAZERUN_TIMEOUT_SECS));
  url.searchParams.set('memory', String(WAZERUN_MEMORY_MB));
  return url.toString();
}

/** 5:00 AM through 6:00 PM America/Chicago, inclusive. */
export function wazeWindowOpen(date: Date) {
  const hour = chicagoParts(date).hour;
  return hour >= 5 && hour <= 18;
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function number(value: unknown) {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function point(value: unknown): [number, number] | null {
  if (Array.isArray(value) && value.length >= 2) {
    const first = number(value[0]);
    const second = number(value[1]);
    if (first == null || second == null) return null;
    if (Math.abs(first) > 90 && Math.abs(second) <= 90) return [second, first];
    if (Math.abs(first) > 90 || Math.abs(second) > 180) return null;
    return [first, second];
  }
  const row = record(value);
  if (!row) return null;
  const lat = number(row.lat ?? row.latitude ?? row.y);
  const lon = number(row.lon ?? row.lng ?? row.longitude ?? row.x);
  if (lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return [lat, lon];
}

function line(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const next = point(item);
    return next ? [next] : [];
  });
}

function reportedAt(row: Record<string, unknown>) {
  const raw = text(row.publishDatetimeUtc) || text(row.updateDatetimeUtc) || text(row.reportedAt);
  return raw && !Number.isNaN(Date.parse(raw)) ? new Date(raw).toISOString() : '';
}

export function normalizeWazeItems(items: unknown[]): Pick<WazeSnapshot, 'alerts' | 'jams'> {
  const alerts: WazeAlert[] = [];
  const jams: WazeJam[] = [];
  for (const item of items) {
    const row = record(item);
    if (!row) continue;
    const kind = text(row.recordType).toLowerCase();
    if (kind === 'jam' || (kind !== 'alert' && row.jamLevel != null && row.alertType == null)) {
      const path = line(row.lineCoordinates ?? row.line);
      if (path.length < 2) continue;
      jams.push({
        street: text(row.street),
        speedKmh: number(row.speedKmh ?? row.speed),
        delaySeconds: number(row.delaySeconds ?? row.delay),
        line: path,
        level: number(row.jamLevel ?? row.level),
      });
      continue;
    }
    if (kind && kind !== 'alert') continue;
    const where = point(row) ?? point([row.latitude, row.longitude]);
    if (!where) continue;
    alerts.push({
      type: text(row.alertType) || text(row.type) || 'MISC',
      subtype: text(row.alertSubtype) || text(row.subtype),
      street: text(row.street) || text(row.alertDescription),
      lat: where[0],
      lon: where[1],
      reportedAt: reportedAt(row),
      reliability: number(row.alertReliability ?? row.reliability),
    });
  }
  alerts.sort((a, b) => Date.parse(b.reportedAt || '0') - Date.parse(a.reportedAt || '0'));
  return {
    alerts: alerts.filter((alert) => inWazeCounty(alert.lat, alert.lon)).slice(0, WAZERUN_MAX),
    jams: jams.filter(jamInWazeCounty).slice(0, WAZERUN_MAX),
  };
}

export function isWazeSnapshot(value: unknown): value is WazeSnapshot {
  const row = record(value);
  return Boolean(row && typeof row.fetchedAt === 'string' && Array.isArray(row.alerts) && Array.isArray(row.jams));
}

export function wazeAlertLabel(type: string) {
  switch (type.toUpperCase()) {
    case 'ACCIDENT':
      return 'Crash';
    case 'HAZARD':
      return 'Hazard';
    case 'ROAD_CLOSED':
      return 'Closure';
    case 'POLICE':
      return 'Police';
    case 'CONSTRUCTION':
      return 'Construction';
    case 'JAM':
      return 'Jam';
    default:
      return 'Alert';
  }
}

export function wazeAgo(iso: string, now: Date) {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return '';
  const minutes = Math.max(0, Math.round((now.getTime() - time) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 36 ? `${hours} hr ago` : '';
}

export function wazeIncidentLine(alert: WazeAlert, now: Date) {
  return [wazeAlertLabel(alert.type), alert.street || 'Bastrop County', wazeAgo(alert.reportedAt, now)].filter(Boolean).join(' · ');
}

export function wazeJamLine(jam: WazeJam) {
  const delay = jam.delaySeconds != null && jam.delaySeconds > 0 ? `${Math.max(1, Math.round(jam.delaySeconds / 60))} min delay` : '';
  return ['Jam', jam.street || 'Bastrop County', delay].filter(Boolean).join(' · ');
}

export function wazeUpdatedLabel(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const clock = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
  return `Updated ${clock}`;
}

export async function fetchWazeSnapshot(token: string, fetchImpl: typeof fetch, now = new Date()): Promise<WazeSnapshot | null> {
  const response = await fetchImpl(wazeRunUrl(), {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/json',
      'content-type': 'application/json',
    },
    body: JSON.stringify(wazeInput),
    signal: AbortSignal.timeout((WAZERUN_TIMEOUT_SECS + 15) * 1000),
  });
  if (!response.ok) return null;
  const body = (await response.json()) as unknown;
  const row = record(body);
  const items = Array.isArray(body) ? body : row && Array.isArray(row.items) ? (row.items as unknown[]) : null;
  if (!items) return null;
  return { fetchedAt: now.toISOString(), ...normalizeWazeItems(items) };
}

export type WazeRefresh = {
  ran: boolean;
  reason: 'ok' | 'closed' | 'token' | 'fetch';
  snapshot: WazeSnapshot | null;
};

/** Does not write storage. A failed run returns the previous snapshot unchanged. */
export async function refreshWazeResult(input: {
  token: string;
  now?: Date;
  force?: boolean;
  previous: WazeSnapshot | null;
  fetchImpl?: typeof fetch;
}): Promise<WazeRefresh> {
  const now = input.now ?? new Date();
  if (!input.force && !wazeWindowOpen(now)) return { ran: false, reason: 'closed', snapshot: input.previous };
  const token = input.token.trim();
  if (!token) return { ran: false, reason: 'token', snapshot: input.previous };
  try {
    const next = await fetchWazeSnapshot(token, input.fetchImpl ?? fetch, now);
    if (!next) return { ran: false, reason: 'fetch', snapshot: input.previous };
    return { ran: true, reason: 'ok', snapshot: next };
  } catch {
    return { ran: false, reason: 'fetch', snapshot: input.previous };
  }
}
