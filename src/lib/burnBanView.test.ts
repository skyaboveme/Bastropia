import assert from 'node:assert/strict';
import test from 'node:test';
import { burnView } from './burnBanView.ts';

test('the burn-ban subtitle is a short line, not the summary paragraph', () => {
  const burn = burnView(new Date('2026-12-18T18:00:00Z'));
  assert.equal(burn.stale, false);
  assert.notEqual(burn.pageIntro, burn.pageLede);
  assert.ok(burn.pageIntro.length < 80);
  assert.match(burn.pageLede, /no burn ban in effect/i);
  assert.doesNotMatch(burn.pageIntro, /Forest Service burn-ban layer/);
});

test('a stale burn-ban subtitle does not repeat the unconfirmed sentence', () => {
  const burn = burnView(new Date('2026-12-22T18:00:00Z'));
  assert.equal(burn.stale, true);
  assert.notEqual(burn.pageIntro, burn.pageLede);
  assert.match(burn.pageLede, /Status not confirmed since/);
  assert.doesNotMatch(burn.pageIntro, /Status not confirmed since/);
});
