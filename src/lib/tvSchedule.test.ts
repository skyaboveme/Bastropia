import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_BUMPERS,
  DEFAULT_VIDEO_SECONDS,
  bumperSeconds,
  buildSlots,
  cycleSeconds,
  formatCentralTime,
  formatClock,
  scheduleAt,
  upNext,
  videoSeconds,
} from './tvSchedule.ts';

const video = (id: string, durationSeconds: number, source: 'youtube' | 'mp4' = 'youtube') => ({ source, videoId: id.padEnd(11, 'x'), title: id, durationSeconds });
const three = [video('a', 100), video('b', 200), video('c', 60)];

test('empty list gives no slots and no schedule', () => {
  assert.deepEqual(buildSlots([]), []);
  assert.equal(scheduleAt([], 123456), null);
  assert.deepEqual(upNext([], 123456), []);
});

test('bumpers interleave after each video and stay 15-20 seconds', () => {
  const slots = buildSlots(three);
  // 3 videos, 4 kinds: pods of 2 so every kind airs each cycle.
  assert.deepEqual(slots.map((s) => s.type), ['video', 'bumper', 'bumper', 'video', 'bumper', 'bumper', 'video', 'bumper', 'bumper']);
  const many = buildSlots(Array.from({ length: 8 }, (_, i) => video(`v${i}`, 60)));
  assert.deepEqual(many.map((s) => s.type), Array.from({ length: 8 }, () => ['video', 'bumper']).flat());
  for (const s of slots) if (s.type === 'bumper') assert.ok(s.durationSeconds >= 15 && s.durationSeconds <= 20);
  assert.equal(bumperSeconds(5), 15);
  assert.equal(bumperSeconds(99), 20);
  assert.equal(bumperSeconds(NaN), 15);
});

test('every bumper kind airs once per cycle even with one video', () => {
  const slots = buildSlots([video('solo', 90)]);
  const kinds = slots.filter((s) => s.type === 'bumper').map((s) => (s.type === 'bumper' ? s.kind : ''));
  assert.deepEqual(kinds, DEFAULT_BUMPERS.map((b) => b.kind));
  assert.equal(slots[0].type, 'video');
  const total = 90 + DEFAULT_BUMPERS.reduce((n, b) => n + b.seconds, 0);
  assert.equal(cycleSeconds(slots), total);
});

test('video seconds fall back to a fixed default', () => {
  assert.equal(videoSeconds(undefined), DEFAULT_VIDEO_SECONDS);
  assert.equal(videoSeconds(NaN), DEFAULT_VIDEO_SECONDS);
  assert.equal(videoSeconds(0), DEFAULT_VIDEO_SECONDS);
  assert.equal(videoSeconds(-4), DEFAULT_VIDEO_SECONDS);
  assert.equal(videoSeconds(2), 5);
  assert.equal(videoSeconds(61.6), 62);
});

test('position is now modulo the cycle', () => {
  const slots = buildSlots(three, [{ kind: 'weather', seconds: 20 }]);
  // cycle: a100 w20 b200 w20 c60 w20 = 420
  assert.equal(cycleSeconds(slots), 420);
  const at = scheduleAt(slots, 420_000 * 7 + 105_500)!;
  assert.equal(at.slotIndex, 1);
  assert.equal(at.slot.type, 'bumper');
  assert.equal(at.offsetSeconds, 5.5);
  assert.equal(at.remainingSeconds, 14.5);
  assert.equal(at.startsAtMs, 420_000 * 7 + 100_000);
  assert.equal(at.endsAtMs, 420_000 * 7 + 120_000);
});

test('slot boundaries are half-open', () => {
  const slots = buildSlots(three, [{ kind: 'weather', seconds: 20 }]);
  const last = scheduleAt(slots, 99_999)!;
  assert.equal(last.slotIndex, 0);
  assert.equal(last.remainingMs, 1);
  const first = scheduleAt(slots, 100_000)!;
  assert.equal(first.slotIndex, 1);
  assert.equal(first.offsetMs, 0);
  const wrap = scheduleAt(slots, 420_000)!;
  assert.equal(wrap.slotIndex, 0);
  assert.equal(wrap.offsetMs, 0);
});

test('negative, zero, huge and fractional timestamps', () => {
  const slots = buildSlots(three, [{ kind: 'weather', seconds: 20 }]);
  const neg = scheduleAt(slots, -1)!;
  assert.equal(neg.slotIndex, slots.length - 1);
  assert.equal(neg.remainingMs, 1);
  assert.equal(scheduleAt(slots, 0)!.slotIndex, 0);
  const huge = 4_102_444_800_000 + 12_345; // year 2100
  const a = scheduleAt(slots, huge)!;
  const b = scheduleAt(slots, huge - 420_000 * 1000)!;
  assert.equal(a.slotIndex, b.slotIndex);
  assert.equal(a.offsetMs, b.offsetMs);
  assert.equal(scheduleAt(slots, 100_000.9)!.offsetMs, 0);
  assert.equal(scheduleAt(slots, NaN), null);
  assert.equal(scheduleAt(slots, Infinity), null);
});

test('one video with no bumpers loops on itself', () => {
  const slots = buildSlots([video('solo', 60)], []);
  assert.equal(slots.length, 1);
  const at = scheduleAt(slots, 150_000)!;
  assert.equal(at.slotIndex, 0);
  assert.equal(at.offsetSeconds, 30);
  const next = upNext(slots, 150_000, 2);
  assert.equal(next.length, 2);
  assert.equal(next[0].startsAtMs, 180_000);
  assert.equal(next[1].startsAtMs, 240_000);
});

test('up next is ordered, contiguous and wraps the cycle', () => {
  const slots = buildSlots(three, [{ kind: 'weather', seconds: 20 }]);
  const now = 380_000; // inside the last bumper (400s end)
  const at = scheduleAt(slots, now)!;
  assert.equal(at.slotIndex, 4);
  const queue = upNext(slots, now, 5);
  assert.equal(queue.length, 5);
  assert.equal(queue[0].startsAtMs, at.endsAtMs);
  assert.equal(queue[0].slot.id, slots[5].id);
  assert.equal(queue[1].slot.id, slots[0].id);
  for (let i = 1; i < queue.length; i += 1) assert.equal(queue[i].startsAtMs, queue[i - 1].endsAtMs);
  assert.equal(queue[1].startsAtMs, 420_000);
  assert.deepEqual(upNext(slots, now, 0), []);
});

test('two viewers on the same list always agree', () => {
  const slots = buildSlots(three);
  const other = buildSlots(three.map((v) => ({ ...v })));
  for (const t of [0, 1, 99_999, 1_800_000_000_123, -5_000_000]) {
    const a = scheduleAt(slots, t)!;
    const b = scheduleAt(other, t)!;
    assert.equal(a.slot.id, b.slot.id);
    assert.equal(a.offsetMs, b.offsetMs);
  }
});

test('Central Time labels ignore the machine zone and daylight saving', () => {
  assert.equal(formatCentralTime(Date.UTC(2026, 11, 19, 1, 5)), '7:05 p.m.'); // CST, UTC-6
  assert.equal(formatCentralTime(Date.UTC(2026, 6, 4, 17, 0)), '12:00 p.m.'); // CDT, UTC-5
  assert.equal(formatCentralTime(Date.UTC(2026, 11, 19, 15, 30)), '9:30 a.m.');
  assert.equal(formatCentralTime(NaN), '');
});

test('clock labels', () => {
  assert.equal(formatClock(245), '4:05');
  assert.equal(formatClock(3725), '1:02:05');
  assert.equal(formatClock(-3), '0:00');
  assert.equal(formatClock(9.9), '0:09');
});

test('mixed YouTube and MP4 slots keep their source and share one clock', () => {
  const slots = buildSlots([video('a', 100), video('clip', 31, 'mp4'), video('c', 60)], [{ kind: 'weather', seconds: 20 }]);
  // a100 w20 clip31 w20 c60 w20 = 251
  assert.equal(cycleSeconds(slots), 251);
  const at = scheduleAt(slots, 251_000 * 3 + 125_000)!;
  assert.equal(at.slot.type === 'video' && at.slot.video.source, 'mp4');
  assert.equal(at.offsetSeconds, 5);
  const next = upNext(slots, 251_000 * 3 + 125_000, 3);
  assert.deepEqual(next.map((q) => q.slot.type), ['bumper', 'video', 'bumper']);
});
