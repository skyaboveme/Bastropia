import assert from 'node:assert/strict';
import test from 'node:test';
import { schoolMarkFor, schoolMarks } from './schoolMarks.ts';

test('every county high school has a local badge', () => {
  assert.deepEqual(
    schoolMarks.map((mark) => mark.id),
    ['bastrop', 'cedar-creek', 'elgin', 'smithville', 'mcdade'],
  );
  assert.equal(schoolMarkFor('Cedar Creek')?.mascot, 'Eagles');
  assert.equal(schoolMarkFor('mcdade')?.src, '/images/schools/mcdade.svg');
  assert.equal(schoolMarkFor('unknown'), undefined);
});
