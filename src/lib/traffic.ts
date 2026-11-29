import { TZ } from './time.ts';

/** Main roads the traffic card counts. Construction on these roads is not a crash. */
export const trafficRoutes = ['SH 71', 'SH 21', 'SH 95', 'US 290'] as const;

export const trafficQuietDetail = 'SH 71, 21, 95, 290';

const routeOrder = new Map<string, number>(trafficRoutes.map((route, index) => [route, index]));

/** A filed accident. A stalled vehicle, a closure, and a work zone do not match. */
const accidentWords = /\b(crash(?:es)?|accidents?|wrecks?|collisions?)\b/i;

export type TrafficAlert = {
  route: string;
  delay: boolean;
  kind: string;
  from: string;
  to: string;
  detail: string;
};

export type TrafficReport = {
  label: string;
  detail: string;
  href: '/traffic';
  title: string;
  checked: string;
  crashes: TrafficAlert[];
  closures: TrafficAlert[];
  other: TrafficAlert[];
};

export function isTrafficAccident(detail: string) {
  return accidentWords.test(detail);
}

export function trafficCheckedLabel(date: Date) {
  const clock = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
  return `${clock} CT`;
}

function onMainRoads(alerts: TrafficAlert[]) {
  return alerts.filter((alert) => routeOrder.has(alert.route));
}

function byRoute(alerts: TrafficAlert[]) {
  return [...alerts].sort((a, b) => (routeOrder.get(a.route) ?? 99) - (routeOrder.get(b.route) ?? 99));
}

function routeList(alerts: TrafficAlert[]) {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const alert of byRoute(alerts)) {
    if (seen.has(alert.route)) continue;
    seen.add(alert.route);
    names.push(alert.route);
  }
  return names;
}

/**
 * Crash count for the four highways, from the same DriveTexas rows /roads uses.
 * `checked` is when this site read the file, in America/Chicago.
 * A failed read should pass nothing here: an empty list is a real zero, not a missed fetch.
 */
export function trafficReport(alerts: TrafficAlert[], checked: string): TrafficReport {
  const filed = onMainRoads(alerts);
  const crashes = byRoute(filed.filter((alert) => isTrafficAccident(alert.detail)));
  const closures = byRoute(filed.filter((alert) => alert.kind === 'closure' && !isTrafficAccident(alert.detail)));
  const other = byRoute(filed.filter((alert) => alert.kind === 'crash' && !isTrafficAccident(alert.detail)));
  const title = `DriveTexas · checked ${checked}`;
  if (!crashes.length) {
    return {
      label: 'None reported',
      detail: trafficQuietDetail,
      href: '/traffic',
      title,
      checked,
      crashes,
      closures,
      other,
    };
  }
  return {
    label: String(crashes.length),
    detail: routeList(crashes).join(', '),
    href: '/traffic',
    title,
    checked,
    crashes,
    closures,
    other,
  };
}
