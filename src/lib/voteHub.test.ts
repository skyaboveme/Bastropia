import assert from 'node:assert/strict';
import test from 'node:test';
import { elections2027, voteDeadlines2027 } from '../data/vote2027.ts';
import { nextElection, upcomingVoteDeadlines } from './voteHub.ts';

test('2027 dates stay on the Secretary of State calendar', () => {
  assert.equal(elections2027[0].electionDay, '2027-05-01');
  assert.equal(elections2027[0].registerBy, '2027-04-01');
  assert.equal(elections2027[1].electionDay, '2027-11-02');
  assert.equal(elections2027[1].registerBy, '2027-10-04');
  assert.ok(voteDeadlines2027.every((item) => item.date.startsWith('2027-')));
});

test('late December 2026 points at the May registration deadline', () => {
  const now = new Date('2026-12-29T18:00:00Z');
  assert.equal(nextElection(now).id, 'may-2027');
  const next = upcomingVoteDeadlines(now).find((item) => item.next);
  assert.equal(next?.id, 'may-register');
});
