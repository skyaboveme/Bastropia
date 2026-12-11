import { TZ } from './time.ts';
import type { TrafficAlert } from './traffic.ts';
import { isTrafficAccident } from './traffic.ts';
import type { WazeAlert, WazeJam } from './wazeTraffic.ts';
import { inWazeCounty, jamInWazeCounty, wazeAgo } from './wazeTraffic.ts';

export type TrafficKind = 'crash' | 'hazard' | 'police' | 'closure' | 'jam';

export const inTrafficCounty = inWazeCounty;
export const jamInCounty = jamInWazeCounty;
export const trafficCountyCenter = { lat: 30.1, lon: -97.31 };

/** Dev-only pins inside the county box, for a local map check when KV is empty. */
export function trafficSampleSnapshot(now = new Date()): { fetchedAt: string; alerts: WazeAlert[]; jams: WazeJam[] } {
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60000).toISOString();
  return {
    fetchedAt: now.toISOString(),
    alerts: [
      { type: 'ACCIDENT', subtype: 'ACCIDENT_MINOR', street: 'SH 71', lat: 30.11, lon: -97.32, reportedAt: ago(4), reliability: 8 },
      { type: 'HAZARD', subtype: 'HAZARD_ON_SHOULDER_CAR_STOPPED', street: 'Main Street', lat: 30.108, lon: -97.318, reportedAt: ago(9), reliability: 6 },
      { type: 'POLICE', subtype: 'POLICE_VISIBLE', street: 'SH 95', lat: 30.2, lon: -97.37, reportedAt: ago(14), reliability: 7 },
      { type: 'JAM', subtype: 'JAM_STAND_STILL_TRAFFIC', street: 'US 290', lat: 30.095, lon: -97.4, reportedAt: ago(2), reliability: 5 },
      { type: 'ROAD_CLOSED', subtype: 'ROAD_CLOSED_EVENT', street: 'SH 21', lat: 30.07, lon: -97.28, reportedAt: ago(20), reliability: 6 },
    ],
    jams: [
      {
        street: 'SH 71',
        speedKmh: 12,
        delaySeconds: 180,
        level: 3,
        line: [
          [30.105, -97.34],
          [30.11, -97.32],
          [30.112, -97.3],
        ],
      },
    ],
  };
}

export type TrafficSlide = {
  kind: TrafficKind | 'now';
  label: string;
  street: string;
  town: string;
  ago: string;
  lat: number | null;
  lon: number | null;
  /** Index into the recent alert list, when this slide is a pin on the map. */
  pin: number | null;
};

/** Individual report slides and map pins older than this stay off the board. */
export const TRAFFIC_RECENT_MS = 3 * 60 * 60 * 1000;

const phrases: Record<string, string> = {
  ACCIDENT: 'Crash',
  ACCIDENT_MINOR: 'Minor crash',
  ACCIDENT_MAJOR: 'Major crash',
  HAZARD: 'Hazard',
  HAZARD_ON_ROAD: 'Hazard on the road',
  HAZARD_ON_SHOULDER: 'Hazard on the shoulder',
  HAZARD_ON_SHOULDER_CAR_STOPPED: 'Car stopped on shoulder',
  HAZARD_ON_ROAD_CAR_STOPPED: 'Car stopped on the road',
  HAZARD_ON_ROAD_OBJECT: 'Object on the road',
  HAZARD_ON_ROAD_POT_HOLE: 'Pothole',
  HAZARD_ON_ROAD_ROAD_KILL: 'Animal in the road',
  HAZARD_ON_SHOULDER_ANIMALS: 'Animal on the shoulder',
  HAZARD_ON_ROAD_CONSTRUCTION: 'Construction',
  HAZARD_ON_ROAD_ICE: 'Ice on the road',
  HAZARD_ON_ROAD_LANE_CLOSED: 'Lane closed',
  HAZARD_ON_ROAD_OIL: 'Oil on the road',
  HAZARD_ON_ROAD_TRAFFIC_LIGHT_FAULT: 'Traffic light out',
  HAZARD_ON_SHOULDER_MISSING_SIGN: 'Missing sign',
  HAZARD_WEATHER: 'Weather hazard',
  HAZARD_WEATHER_FLOOD: 'Flooding',
  HAZARD_WEATHER_FOG: 'Fog',
  HAZARD_WEATHER_HAIL: 'Hail',
  HAZARD_WEATHER_HEAVY_RAIN: 'Heavy rain',
  HAZARD_WEATHER_FREEZING_RAIN: 'Freezing rain',
  POLICE: 'Police',
  POLICE_VISIBLE: 'Police',
  POLICE_HIDING: 'Police',
  ROAD_CLOSED: 'Closure',
  ROAD_CLOSED_EVENT: 'Road closed',
  ROAD_CLOSED_CONSTRUCTION: 'Closed for construction',
  ROAD_CLOSED_HAZARD: 'Closed for a hazard',
  CONSTRUCTION: 'Construction',
  JAM: 'Slowdown',
  JAM_LIGHT_TRAFFIC: 'Slow traffic',
  JAM_MODERATE_TRAFFIC: 'Slow traffic',
  JAM_HEAVY_TRAFFIC: 'Heavy traffic',
  JAM_STAND_STILL_TRAFFIC: 'Stopped traffic',
};

const towns = [
  { name: 'Bastrop', lat: 30.1105, lon: -97.3153 },
  { name: 'Elgin', lat: 30.3494, lon: -97.3703 },
  { name: 'Smithville', lat: 30.0085, lon: -97.1594 },
  { name: 'Cedar Creek', lat: 30.084, lon: -97.501 },
  { name: 'Paige', lat: 30.2108, lon: -97.0758 },
  { name: 'McDade', lat: 30.2835, lon: -97.2394 },
  { name: 'Rosanky', lat: 29.93, lon: -97.31 },
];

export function wazeKind(type: string): TrafficKind {
  switch (type.toUpperCase()) {
    case 'ACCIDENT':
      return 'crash';
    case 'POLICE':
      return 'police';
    case 'ROAD_CLOSED':
      return 'closure';
    case 'JAM':
      return 'jam';
    default:
      return 'hazard';
  }
}

/** Plain English for a Waze type or subtype. Codes stay off the card. */
export function wazePlainLabel(type: string, subtype = '') {
  const specific = (subtype || '').toUpperCase();
  if (phrases[specific]) return phrases[specific];
  const general = (type || '').toUpperCase();
  if (phrases[general]) return phrases[general];
  const words = (specific || general || 'ALERT').toLowerCase().replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function miles(aLat: number, aLon: number, bLat: number, bLon: number) {
  const earth = 3958.8;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLon = ((bLon - aLon) * Math.PI) / 180;
  const lat1 = (aLat * Math.PI) / 180;
  const lat2 = (bLat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * earth * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Nearest county town when the pin is close enough to name one. */
export function townNear(lat: number, lon: number) {
  let best = '';
  let distance = 10;
  for (const town of towns) {
    const next = miles(lat, lon, town.lat, town.lon);
    if (next < distance) {
      distance = next;
      best = town.name;
    }
  }
  return best;
}

function townInText(value: string) {
  const text = value.toLowerCase();
  return towns.find((town) => text.includes(town.name.toLowerCase()))?.name ?? '';
}

export function trafficUpdatedLabel(iso: string | null | undefined) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const clock = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return `Updated ${clock} CT`;
}

export function trafficCounts(alerts: WazeAlert[], jams: WazeJam[], txdot: TrafficAlert[] = []) {
  const counts = { crashes: 0, hazards: 0, police: 0, closures: 0, slowdowns: jams.length };
  for (const alert of alerts) {
    const kind = wazeKind(alert.type);
    if (kind === 'crash') counts.crashes += 1;
    else if (kind === 'police') counts.police += 1;
    else if (kind === 'closure') counts.closures += 1;
    else counts.hazards += 1;
  }
  for (const alert of txdot) {
    if (isTrafficAccident(alert.detail)) counts.crashes += 1;
    else if (alert.kind === 'closure') counts.closures += 1;
  }
  return counts;
}

export function trafficCountLine(counts: ReturnType<typeof trafficCounts>) {
  const crashHazard = counts.crashes + counts.hazards;
  const parts: string[] = [];
  if (crashHazard) parts.push(`${crashHazard} ${crashHazard === 1 ? 'crash/hazard' : 'crashes/hazards'}`);
  if (counts.police) parts.push(`${counts.police} police`);
  if (counts.closures) parts.push(`${counts.closures} ${counts.closures === 1 ? 'closure' : 'closures'}`);
  if (counts.slowdowns) parts.push(`${counts.slowdowns} ${counts.slowdowns === 1 ? 'slowdown' : 'slowdowns'}`);
  return parts.join(', ');
}

/**
 * Five newest Waze alerts. DriveTexas crashes and closures fill empty slots.
 * Those rows have no report time, so they do not jump ahead of a timed Waze alert.
 */
export function latestTrafficReports(
  alerts: WazeAlert[],
  txdot: TrafficAlert[],
  now: Date,
  limit = 5,
): TrafficSlide[] {
  const ordered = alerts
    .map((alert, index) => ({ alert, index }))
    .sort((a, b) => Date.parse(b.alert.reportedAt || '0') - Date.parse(a.alert.reportedAt || '0'));
  const slides: TrafficSlide[] = ordered.slice(0, limit).map(({ alert, index }) => ({
    kind: wazeKind(alert.type),
    label: wazePlainLabel(alert.type, alert.subtype),
    street: alert.street || 'Bastrop County',
    town: townNear(alert.lat, alert.lon),
    ago: wazeAgo(alert.reportedAt, now),
    lat: alert.lat,
    lon: alert.lon,
    pin: index,
  }));
  if (slides.length >= limit) return slides;
  const filed = txdot.filter((alert) => isTrafficAccident(alert.detail) || alert.kind === 'closure');
  for (const alert of filed) {
    if (slides.length >= limit) break;
    const crash = isTrafficAccident(alert.detail);
    slides.push({
      kind: crash ? 'crash' : 'closure',
      label: crash ? 'Crash' : 'Closure',
      street: alert.route,
      town: townInText(`${alert.from} ${alert.to} ${alert.detail}`),
      ago: 'DriveTexas',
      lat: null,
      lon: null,
      pin: null,
    });
  }
  return slides;
}

export function isRecentTrafficReport(iso: string, now: Date, windowMs = TRAFFIC_RECENT_MS) {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return false;
  const age = now.getTime() - time;
  return age >= -60_000 && age <= windowMs;
}

function isStoppedOrHeavyAlert(alert: WazeAlert) {
  const subtype = `${alert.type} ${alert.subtype}`.toUpperCase();
  if (!subtype.includes('JAM') && wazeKind(alert.type) !== 'jam') return false;
  return subtype.includes('HEAVY') || subtype.includes('STAND_STILL') || subtype.includes('STANDSTILL');
}

function isStoppedOrHeavyJam(jam: WazeJam) {
  return (jam.level ?? 0) >= 3;
}

export type TrafficNowCounts = {
  crashes: number;
  stopped: number;
  hazards: number;
  police: number;
  closures: number;
};

/** Active reports in the latest pull, including ones older than three hours. */
export function trafficNowCounts(alerts: WazeAlert[], jams: WazeJam[]): TrafficNowCounts {
  const counts: TrafficNowCounts = { crashes: 0, stopped: 0, hazards: 0, police: 0, closures: 0 };
  for (const alert of alerts) {
    const kind = wazeKind(alert.type);
    if (kind === 'crash') counts.crashes += 1;
    else if (kind === 'police') counts.police += 1;
    else if (kind === 'closure') counts.closures += 1;
    else if (isStoppedOrHeavyAlert(alert)) counts.stopped += 1;
    else if (kind === 'jam') continue;
    else counts.hazards += 1;
  }
  for (const jam of jams) {
    if (isStoppedOrHeavyJam(jam)) counts.stopped += 1;
  }
  return counts;
}

export function trafficNowLine(counts: TrafficNowCounts) {
  const parts: string[] = [];
  if (counts.crashes) parts.push(`${counts.crashes} ${counts.crashes === 1 ? 'crash' : 'crashes'}`);
  if (counts.stopped) parts.push(`${counts.stopped} stopped or heavy`);
  if (counts.hazards) parts.push(`${counts.hazards} ${counts.hazards === 1 ? 'hazard' : 'hazards'}`);
  if (counts.police) parts.push(`${counts.police} police`);
  if (counts.closures) parts.push(`${counts.closures} ${counts.closures === 1 ? 'closure' : 'closures'}`);
  return parts.join(', ');
}

/** The street with the heaviest mix of crashes, closures, and stopped traffic. */
export function worstCorridor(alerts: WazeAlert[], jams: WazeJam[]) {
  const scores = new Map<string, { score: number; label: string; n: number }>();
  const add = (street: string, score: number) => {
    const label = street.trim();
    if (!label || label.toLowerCase() === 'bastrop county') return;
    const key = label.toLowerCase().replace(/\s+/g, ' ');
    const row = scores.get(key) ?? { score: 0, label, n: 0 };
    row.score += score;
    row.n += 1;
    if (label.length > row.label.length) row.label = label;
    scores.set(key, row);
  };
  for (const alert of alerts) {
    const kind = wazeKind(alert.type);
    const score = kind === 'closure' ? 5 : kind === 'crash' ? 4 : isStoppedOrHeavyAlert(alert) ? 3 : kind === 'hazard' ? 2 : 1;
    add(alert.street, score);
  }
  for (const jam of jams) add(jam.street, isStoppedOrHeavyJam(jam) ? 3 : 1);
  let best: { score: number; label: string; n: number } | null = null;
  for (const row of scores.values()) {
    if (!best || row.score > best.score || (row.score === best.score && row.n > best.n)) best = row;
  }
  return best?.label ?? '';
}

export function trafficNowSlide(alerts: WazeAlert[], jams: WazeJam[], fetchedAt: string | null | undefined, now: Date): TrafficSlide {
  const counts = trafficNowCounts(alerts, jams);
  const line = trafficNowLine(counts);
  const corridor = worstCorridor(alerts, jams);
  const relative = fetchedAt ? wazeAgo(fetchedAt, now) : '';
  const ago = relative ? `Updated ${relative}` : '';
  const clear = !alerts.length && !jams.length;
  const summary = clear ? 'Traffic is clear' : line || (jams.length ? 'Slow traffic' : 'Traffic is clear');
  return {
    kind: 'now',
    label: 'Right now',
    street: corridor && !clear ? `${summary}. Worst on ${corridor}` : summary,
    town: '',
    ago,
    lat: null,
    lon: null,
    pin: null,
  };
}

/** Waze alerts from the last three hours, newest first. The pin index matches this list. */
export function recentTrafficReports(alerts: WazeAlert[], now: Date): { alerts: WazeAlert[]; slides: TrafficSlide[] } {
  const recent = alerts
    .filter((alert) => isRecentTrafficReport(alert.reportedAt, now))
    .sort((a, b) => Date.parse(b.reportedAt || '0') - Date.parse(a.reportedAt || '0'));
  return {
    alerts: recent,
    slides: recent.map((alert, index) => ({
      kind: wazeKind(alert.type),
      label: wazePlainLabel(alert.type, alert.subtype),
      street: alert.street || 'Bastrop County',
      town: townNear(alert.lat, alert.lon),
      ago: wazeAgo(alert.reportedAt, now),
      lat: alert.lat,
      lon: alert.lon,
      pin: index,
    })),
  };
}

export function trafficEmptyRecentSlide(): TrafficSlide {
  return {
    kind: 'now',
    label: 'No reports in the last 3 hours',
    street: '',
    town: '',
    ago: '',
    lat: null,
    lon: null,
    pin: null,
  };
}
