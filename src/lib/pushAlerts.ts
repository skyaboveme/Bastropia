/** Pure selection for severe-weather and urgent breaking pushes. No network. */

export const COUNTY_ZONES = ['TXC021', 'TXZ192'] as const;

export const WARNING_EVENTS = ['Tornado Warning', 'Severe Thunderstorm Warning', 'Flash Flood Warning'] as const;

const warningEvents = new Set<string>(WARNING_EVENTS);

const urgentTitle = /\b(tornado warning|flash flood|evacuat(?:e|ion)|shooting|shots fired|explosion|hostage|amber alert)\b/i;

export type PushCandidate = {
  id: string;
  title: string;
  body: string;
  url: string;
};

export function alertNoteId(prefix: string, raw: string) {
  const clean = raw.replace(/[^A-Za-z0-9_-]/g, '').slice(-70);
  return `${prefix}${clean || 'alert'}`.slice(0, 90);
}

export function nwsWarnings(
  features: { id?: string; properties?: { event?: string; headline?: string; areaDesc?: string } }[],
): PushCandidate[] {
  const seen = new Set<string>();
  const items: PushCandidate[] = [];
  for (const feature of features) {
    const event = feature.properties?.event || '';
    if (!warningEvents.has(event)) continue;
    const raw = feature.id || feature.properties?.headline || event;
    const id = alertNoteId('nws', raw);
    if (seen.has(id)) continue;
    seen.add(id);
    const area = feature.properties?.areaDesc?.trim();
    items.push({
      id,
      title: event,
      body: (feature.properties?.headline || area || 'Bastrop County').slice(0, 240),
      url: '/weather',
    });
  }
  return items;
}

export function urgentBreaking(items: { title: string; href: string }[]): PushCandidate[] {
  const seen = new Set<string>();
  const picked: PushCandidate[] = [];
  for (const item of items) {
    if (!urgentTitle.test(item.title)) continue;
    const id = alertNoteId('brk', item.href || item.title);
    if (seen.has(id)) continue;
    seen.add(id);
    picked.push({
      id,
      title: 'Breaking',
      body: item.title.slice(0, 240),
      url: item.href.startsWith('/') ? item.href : '/news',
    });
  }
  return picked.slice(0, 2);
}

/** True when this subscriber has had fewer than `cap` pushes in the last hour. */
export function underHourlyCap(sentAt: string[], now: number, cap = 3) {
  const cutoff = now - 60 * 60 * 1000;
  const recent = sentAt.filter((stamp) => {
    const time = Date.parse(stamp);
    return Number.isFinite(time) && time >= cutoff;
  });
  return recent.length < cap;
}
