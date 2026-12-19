/**
 * Bastropia TV schedule. A pure, clock-driven playout list: no state, no
 * timezone dependence, no Astro or Cloudflare imports.
 *
 * The channel loops forever. Every video is followed by one or more short
 * "bumper" slates. Given Date.now() the position in the loop is
 * nowMs modulo the cycle length, so every viewer holding the same program
 * list sees the same thing at the same moment.
 *
 * Slots are half-open: a slot owns [start, end). At the exact boundary the
 * next slot is current, with offset 0.
 */

export const BUMPER_MIN_SECONDS = 15;
export const BUMPER_MAX_SECONDS = 20;
/** Used when a video's length is not known. Every viewer must use the same value. */
export const DEFAULT_VIDEO_SECONDS = 180;
export const MIN_VIDEO_SECONDS = 5;
export const UP_NEXT_COUNT = 5;

export type BumperKind = 'weather' | 'events' | 'movies' | 'sponsor';

export type BumperSpec = { kind: BumperKind; seconds: number };

/** Order matters: it is the on-air rotation. */
export const DEFAULT_BUMPERS: BumperSpec[] = [
  { kind: 'weather', seconds: 20 },
  { kind: 'events', seconds: 18 },
  { kind: 'movies', seconds: 18 },
  { kind: 'sponsor', seconds: 15 },
];

export type ProgramVideo = { videoId: string; durationSeconds: number };

export type VideoSlot<V extends ProgramVideo = ProgramVideo> = {
  type: 'video';
  /** Stable within one program list. */
  id: string;
  durationSeconds: number;
  video: V;
};

export type BumperSlot = {
  type: 'bumper';
  id: string;
  durationSeconds: number;
  kind: BumperKind;
};

export type Slot<V extends ProgramVideo = ProgramVideo> = VideoSlot<V> | BumperSlot;

export function videoSeconds(value: unknown) {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : DEFAULT_VIDEO_SECONDS;
  return n >= MIN_VIDEO_SECONDS ? n : n > 0 ? MIN_VIDEO_SECONDS : DEFAULT_VIDEO_SECONDS;
}

export function bumperSeconds(value: unknown) {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : BUMPER_MIN_SECONDS;
  return Math.min(BUMPER_MAX_SECONDS, Math.max(BUMPER_MIN_SECONDS, n));
}

/**
 * One cycle: V0, bumper, V1, bumper, ... With fewer videos than bumper kinds,
 * each video is followed by a short pod of bumpers so every kind still airs
 * once per cycle. No videos means no schedule (callers show a slate).
 */
export function buildSlots<V extends ProgramVideo>(videos: V[], bumpers: BumperSpec[] = DEFAULT_BUMPERS): Slot<V>[] {
  if (!videos.length) return [];
  const slots: Slot<V>[] = [];
  const pod = bumpers.length ? Math.max(1, Math.ceil(bumpers.length / videos.length)) : 0;
  let b = 0;
  videos.forEach((video, i) => {
    slots.push({ type: 'video', id: `v${i}:${video.videoId}`, durationSeconds: videoSeconds(video.durationSeconds), video });
    for (let j = 0; j < pod; j += 1) {
      const spec = bumpers[b % bumpers.length];
      slots.push({ type: 'bumper', id: `b${b}:${spec.kind}`, durationSeconds: bumperSeconds(spec.seconds), kind: spec.kind });
      b += 1;
    }
  });
  return slots;
}

export function cycleSeconds(slots: Slot[]) {
  return slots.reduce((sum, slot) => sum + slot.durationSeconds, 0);
}

export type NowPlaying<S extends Slot = Slot> = {
  slot: S;
  slotIndex: number;
  cycleMs: number;
  /** Epoch ms when this slot started and will end. */
  startsAtMs: number;
  endsAtMs: number;
  offsetMs: number;
  offsetSeconds: number;
  remainingMs: number;
  remainingSeconds: number;
};

function mod(n: number, m: number) {
  return ((n % m) + m) % m;
}

/** The slot on air at nowMs, or null for an empty list or a non-finite clock. */
export function scheduleAt<V extends ProgramVideo>(slots: Slot<V>[], nowMs: number): NowPlaying<Slot<V>> | null {
  if (!slots.length || !Number.isFinite(nowMs)) return null;
  const cycleMs = cycleSeconds(slots) * 1000;
  const now = Math.floor(nowMs);
  const position = mod(now, cycleMs);
  const cycleStart = now - position;
  let start = 0;
  for (let i = 0; i < slots.length; i += 1) {
    const end = start + slots[i].durationSeconds * 1000;
    if (position < end) {
      return {
        slot: slots[i],
        slotIndex: i,
        cycleMs,
        startsAtMs: cycleStart + start,
        endsAtMs: cycleStart + end,
        offsetMs: position - start,
        offsetSeconds: (position - start) / 1000,
        remainingMs: end - position,
        remainingSeconds: (end - position) / 1000,
      };
    }
    start = end;
  }
  return null;
}

export type QueueItem<V extends ProgramVideo = ProgramVideo> = { slot: Slot<V>; startsAtMs: number; endsAtMs: number };

/** The next `count` slots after the current one, wrapping into the next cycle. */
export function upNext<V extends ProgramVideo>(slots: Slot<V>[], nowMs: number, count = UP_NEXT_COUNT): QueueItem<V>[] {
  const current = scheduleAt(slots, nowMs);
  if (!current || count <= 0) return [];
  const items: QueueItem<V>[] = [];
  let start = current.endsAtMs;
  for (let i = 1; i <= count; i += 1) {
    const slot = slots[(current.slotIndex + i) % slots.length];
    const end = start + slot.durationSeconds * 1000;
    items.push({ slot, startsAtMs: start, endsAtMs: end });
    start = end;
  }
  return items;
}

const centralClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/** "7:05 p.m." in Central Time whatever the machine's own zone is. */
export function formatCentralTime(ms: number) {
  if (!Number.isFinite(ms)) return '';
  return centralClock
    .format(new Date(ms))
    .replace(/[  ]/g, ' ')
    .replace(/\s?AM$/i, ' a.m.')
    .replace(/\s?PM$/i, ' p.m.');
}

/** 245 -> "4:05", 3725 -> "1:02:05". */
export function formatClock(totalSeconds: number) {
  const s = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
