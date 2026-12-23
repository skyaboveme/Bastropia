import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AD_EVERY,
  createPlayerQueue,
  nextQueueId,
  onAdFinished,
  onManualPick,
  onVideoEnded,
  onVideoStarted,
} from './dailyPlayerQueue.ts';

const ids = ['daily000001', 'story000001', 'story000002', 'towns000001'];

test('the queue starts idle and does not insert a commercial before the first video', () => {
  const queue = createPlayerQueue(ids);
  assert.equal(queue.currentId, 'daily000001');
  assert.equal(queue.finishedCount, 0);
  assert.equal(queue.chainActive, false);
  assert.equal(queue.playingAd, false);
  assert.equal(nextQueueId(queue), 'story000001');
});

test('the first finished video advances with no commercial', () => {
  let queue = onVideoStarted(createPlayerQueue(ids));
  const step = onVideoEnded(queue);
  assert.equal(step.action, 'next');
  assert.equal(step.videoId, 'story000001');
  assert.equal(step.queue.finishedCount, 1);
  assert.equal(step.queue.playingAd, false);
});

test('every second finished video plays a commercial before the next item', () => {
  let queue = onVideoStarted(createPlayerQueue(ids));
  queue = onVideoEnded(queue).queue;
  const step = onVideoEnded(queue);
  assert.equal(AD_EVERY, 2);
  assert.equal(step.action, 'ad');
  assert.equal(step.videoId, 'story000002');
  assert.equal(step.queue.playingAd, true);
  assert.equal(step.queue.finishedCount, 2);
});

test('finishing or skipping a commercial continues to the waiting next video', () => {
  let queue = onVideoStarted(createPlayerQueue(ids));
  queue = onVideoEnded(queue).queue;
  queue = onVideoEnded(queue).queue;
  const step = onAdFinished(queue);
  assert.equal(step.action, 'next');
  assert.equal(step.videoId, 'story000002');
  assert.equal(step.queue.playingAd, false);
  assert.equal(step.queue.currentId, 'story000002');
});

test('a manual click plays that video immediately and resets the commercial counter', () => {
  let queue = onVideoStarted(createPlayerQueue(ids));
  queue = onVideoEnded(queue).queue;
  const picked = onManualPick(queue, 'towns000001');
  assert.equal(picked.action, 'next');
  assert.equal(picked.videoId, 'towns000001');
  assert.equal(picked.queue.finishedCount, 0);
  assert.equal(picked.queue.playingAd, false);
  const afterPick = onVideoEnded(picked.queue);
  assert.equal(afterPick.action, 'stop');
});

test('after a manual click, the next two finished videos bring the commercial back', () => {
  let queue = onManualPick(onVideoStarted(createPlayerQueue(ids)), 'story000001').queue;
  const first = onVideoEnded(queue);
  assert.equal(first.action, 'next');
  assert.equal(first.videoId, 'story000002');
  const second = onVideoEnded(first.queue);
  assert.equal(second.action, 'ad');
  assert.equal(second.videoId, 'towns000001');
});

test('the chain stops after the last video, even when the finish count is even', () => {
  let queue = onVideoStarted(createPlayerQueue(ids));
  queue = onVideoEnded(queue).queue;
  queue = onAdFinished(onVideoEnded(queue).queue).queue;
  queue = onVideoEnded(queue).queue;
  const last = onVideoEnded(queue);
  assert.equal(last.action, 'stop');
  assert.equal(last.queue.finishedCount, 4);
  assert.equal(last.queue.playingAd, false);
});
