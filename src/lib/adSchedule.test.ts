import assert from 'node:assert/strict';
import test from 'node:test';
import {
  expandMonthRange,
  isBooked,
  mergeBookings,
  monthsAreContiguous,
  seedBookings,
  selectionSummary,
  slotsFromReservation,
  upcomingDays,
  upcomingMonths,
} from './adSchedule.ts';

const today = new Date('2026-12-12T18:00:00Z');

test('the next twelve months start with the Chicago month', () => {
  const months = upcomingMonths(today, 12);
  assert.equal(months.length, 12);
  assert.equal(months[0], '2026-12');
  assert.equal(months[1], '2027-01');
  assert.equal(months[11], '2027-11');
});

test('seed bookings block one front-page month and two anchor days', () => {
  const bookings = seedBookings(today);
  const days = upcomingDays(today, 42);
  assert.equal(isBooked(bookings, 'front-banner', '2027-01'), true);
  assert.equal(isBooked(bookings, 'front-banner', '2026-12'), false);
  assert.equal(isBooked(bookings, 'scores-banner', '2026-12'), true);
  assert.equal(isBooked(bookings, 'anchor', days[3]), true);
  assert.equal(isBooked(bookings, 'anchor', days[4]), false);
});

test('live bookings add to the seed without duplicating a slot', () => {
  const merged = mergeBookings(seedBookings(today), [
    { placement: 'front-banner', slot: '2027-01' },
    { placement: 'weekend-banner', slot: '2027-03' },
  ]);
  assert.equal(merged.filter((item) => item.placement === 'front-banner' && item.slot === '2027-01').length, 1);
  assert.equal(isBooked(merged, 'weekend-banner', '2027-03'), true);
});

test('selected months become a start date, a count, and the exact slot list', () => {
  const picked = selectionSummary(['2027-02', '2027-01']);
  assert.equal(picked.start, '2027-01-01');
  assert.equal(picked.count, 2);
  assert.equal(picked.slots, '2027-01,2027-02');
  assert.equal(monthsAreContiguous(['2027-01', '2027-02']), true);
  assert.equal(monthsAreContiguous(['2027-01', '2027-03']), false);
});

test('a reservation records the named slots, or the months implied by the start and count', () => {
  assert.deepEqual(slotsFromReservation('news-banner', '2027-04-01', 1, '2027-04,2027-06'), [
    { placement: 'news-banner', slot: '2027-04' },
    { placement: 'news-banner', slot: '2027-06' },
  ]);
  assert.deepEqual(expandMonthRange('2027-01-01', 2), ['2027-01', '2027-02']);
  assert.deepEqual(slotsFromReservation('anchor', '2027-01-15', 1, ''), [
    { placement: 'anchor', slot: '2027-01-15' },
  ]);
});
