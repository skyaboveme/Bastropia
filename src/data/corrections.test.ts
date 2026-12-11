import assert from 'node:assert/strict';
import test from 'node:test';
import { correctionDate, corrections } from './corrections.ts';

test('the public log starts empty and dates stay on the calendar day', () => {
  assert.deepEqual(corrections, []);
  assert.equal(correctionDate('2026-12-02'), 'December 2, 2026');
});
