import assert from 'node:assert/strict';
import test from 'node:test';
import { datedDeadlines, nextDeadline } from './propertyTax.ts';

test('late December highlights the next January 31 payment date', () => {
  const now = new Date('2026-12-29T18:00:00Z');
  const next = nextDeadline(now);
  assert.equal(next.id, 'pay');
  assert.equal(next.date, '2027-01-31');
  const rows = datedDeadlines(now);
  assert.equal(rows.filter((item) => item.next).length, 1);
  assert.equal(rows[0].year, 2027);
});

test('after January 31 the next date is the homestead notice window', () => {
  const next = nextDeadline(new Date('2027-02-02T18:00:00Z'));
  assert.equal(next.id, 'notice-homestead');
  assert.equal(next.date, '2027-04-01');
});
