import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  dailyEditionFromTitle,
  dailyFeatureBadge,
  dailyFeatureDek,
  dailyFeatureHeading,
  dailySourceLabel,
  isEveningEditionTitle,
} from './dailyEdition.ts';

const morning = 'TCEQ Power Plant Deadline & Smithville SH 95 | Bastropia Daily';
const evening = 'Evening Edition: TCEQ Deadline Tonight | Bastropia Daily';

test('a title with Evening Edition is the evening Daily', () => {
  assert.equal(isEveningEditionTitle(evening), true);
  assert.equal(dailyEditionFromTitle(evening), 'evening');
  assert.equal(dailyFeatureHeading(evening), 'Bastropia Daily · Evening Edition');
  assert.equal(dailyFeatureDek(evening), "Tonight's newest episode from the Bastropia YouTube channel.");
  assert.equal(dailyFeatureBadge(evening), 'Evening Edition');
  assert.equal(dailySourceLabel(evening), 'Bastropia Daily · Evening Edition');
});

test('any other Daily title is the morning edition', () => {
  assert.equal(isEveningEditionTitle(morning), false);
  assert.equal(dailyEditionFromTitle(morning), 'morning');
  assert.equal(dailyFeatureHeading(morning), 'Bastropia Daily · Morning Edition');
  assert.equal(dailyFeatureDek(morning), "This morning's newest episode from the Bastropia YouTube channel.");
  assert.equal(dailyFeatureBadge(morning), 'Morning Edition');
  assert.equal(dailySourceLabel(morning), 'Bastropia Daily · Morning Edition');
});

test('Evening Edition matching ignores case', () => {
  assert.equal(dailyEditionFromTitle('evening edition: late council vote | Bastropia Daily'), 'evening');
});

test('a missing title keeps the generic Daily copy', () => {
  assert.equal(dailyFeatureHeading(''), 'Bastropia Daily');
  assert.equal(dailyFeatureDek(null), 'The newest full episode from the Bastropia YouTube channel.');
  assert.equal(dailyFeatureBadge(undefined), 'Latest episode');
  assert.equal(dailySourceLabel(''), 'Bastropia Daily');
});
