/** Open and booked months for page sponsors, and days for the anchor mention. */

export const pageSponsorIds = [
  'front-banner',
  'news-banner',
  'scores-banner',
  'event-banner',
  'weather-banner',
  'weekend-banner',
] as const;

export type PageSponsorId = (typeof pageSponsorIds)[number];
export const anchorPlacementId = 'anchor';

export type AdBooking = {
  placement: string;
  /** YYYY-MM for a page sponsor, YYYY-MM-DD for an anchor mention. */
  slot: string;
};

const chicago = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function chicagoParts(date: Date) {
  const parts = Object.fromEntries(chicago.formatToParts(date).map((part) => [part.type, part.value]));
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) };
}

export function monthKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function dayKey(year: number, month: number, day: number) {
  return `${monthKey(year, month)}-${String(day).padStart(2, '0')}`;
}

function shiftMonth(year: number, month: number, delta: number) {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function upcomingMonths(from: Date, count = 12) {
  const { year, month } = chicagoParts(from);
  return Array.from({ length: count }, (_, index) => {
    const next = shiftMonth(year, month, index);
    return monthKey(next.year, next.month);
  });
}

export function monthLabel(slot: string) {
  const [year, month] = slot.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
}

export function monthStart(slot: string) {
  return `${slot}-01`;
}

export function upcomingDays(from: Date, count = 42) {
  const { year, month, day } = chicagoParts(from);
  const start = new Date(Date.UTC(year, month - 1, day));
  return Array.from({ length: count }, (_, index) => {
    const next = new Date(start);
    next.setUTCDate(start.getUTCDate() + index);
    return dayKey(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
  });
}

export function dayLabel(slot: string) {
  const [year, month, day] = slot.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day)),
  );
}

export function isBooked(bookings: AdBooking[], placement: string, slot: string) {
  return bookings.some((item) => item.placement === placement && item.slot === slot);
}

/** A few slots are already taken so the picker can show Open and Booked together. */
export function seedBookings(from: Date): AdBooking[] {
  const months = upcomingMonths(from, 12);
  const days = upcomingDays(from, 42);
  return [
    { placement: 'front-banner', slot: months[1] },
    { placement: 'news-banner', slot: months[2] },
    { placement: 'scores-banner', slot: months[0] },
    { placement: 'anchor', slot: days[3] },
    { placement: 'anchor', slot: days[10] },
  ];
}

export function mergeBookings(seed: AdBooking[], extra: AdBooking[]) {
  const seen = new Set<string>();
  const merged: AdBooking[] = [];
  for (const item of [...seed, ...extra]) {
    const key = `${item.placement}:${item.slot}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({ placement: item.placement, slot: item.slot });
  }
  return merged;
}

export function monthsAreContiguous(slots: string[]) {
  const sorted = [...slots].sort();
  for (let index = 1; index < sorted.length; index += 1) {
    const [year, month] = sorted[index - 1].split('-').map(Number);
    const next = shiftMonth(year, month, 1);
    if (monthKey(next.year, next.month) !== sorted[index]) return false;
  }
  return true;
}

export function selectionSummary(slots: string[]) {
  const sorted = [...slots].sort();
  if (!sorted.length) return { start: '', count: 0, slots: '' };
  return {
    start: sorted[0].length === 7 ? monthStart(sorted[0]) : sorted[0],
    count: sorted.length,
    slots: sorted.join(','),
  };
}

export function expandMonthRange(start: string, count: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || count < 1) return [];
  const [year, month] = start.split('-').map(Number);
  return Array.from({ length: count }, (_, index) => {
    const next = shiftMonth(year, month, index);
    return monthKey(next.year, next.month);
  });
}

export function slotsFromReservation(placement: string, start: string, count: number, slots: string) {
  const listed = slots
    .split(',')
    .map((item) => item.trim())
    .filter((item) => /^\d{4}-\d{2}(-\d{2})?$/.test(item));
  if (listed.length) return listed.map((slot) => ({ placement, slot }));
  if (placement === anchorPlacementId && /^\d{4}-\d{2}-\d{2}$/.test(start)) {
    return [{ placement, slot: start }];
  }
  if (pageSponsorIds.includes(placement as PageSponsorId)) {
    return expandMonthRange(start, count).map((slot) => ({ placement, slot }));
  }
  return [];
}
