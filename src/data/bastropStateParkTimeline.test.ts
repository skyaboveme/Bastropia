import assert from 'node:assert/strict';
import test from 'node:test';
import { bastropStateParkTimeline, landmarkIsPast } from './bastropStateParkTimeline.ts';

test('the park timeline has 19 events and marks this season after the end date', () => {
  assert.equal(bastropStateParkTimeline.events.length, 19);
  assert.equal(bastropStateParkTimeline.eras.length, 5);
  const burns = bastropStateParkTimeline.events.find((event) => event.id === 'e2026a');
  const hunt = bastropStateParkTimeline.events.find((event) => event.id === 'e2026b');
  const holly = bastropStateParkTimeline.events.find((event) => event.id === 'e2026c');
  const noon = new Date('2026-12-12T18:00:00Z');
  assert.equal(landmarkIsPast(burns?.ends, noon), true);
  assert.equal(landmarkIsPast(hunt?.ends, noon), false);
  assert.equal(landmarkIsPast(holly?.ends, noon), false);
  assert.equal(landmarkIsPast(holly?.ends, new Date('2026-12-20T18:00:00Z')), true);
  assert.equal(landmarkIsPast(undefined, noon), false);
});
