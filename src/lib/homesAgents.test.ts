import assert from 'node:assert/strict';
import test from 'node:test';
import { directoryEntries } from '../data/directory.ts';
import { directoryAdditionEntries, isClosedDirectoryEntry } from './directoryFollow.ts';
import { homesAgents, isHomesAgent } from './homesAgents.ts';

test('real estate agents are realtors and brokers, not developers or lenders', () => {
  assert.equal(isHomesAgent({ category: 'Realtors' }), true);
  assert.equal(isHomesAgent({ category: 'Real Estate Brokers' }), true);
  assert.equal(isHomesAgent({ category: 'Real Estate Development' }), false);
  assert.equal(isHomesAgent({ category: 'Mortgage / Loan Companies' }), false);
  assert.equal(isHomesAgent({ category: 'Real Estate Investment / Management' }), false);
});

test('the directory snapshot includes Bastrop County real estate agents', () => {
  const open = [...directoryEntries, ...directoryAdditionEntries()].filter((entry) => !isClosedDirectoryEntry(entry));
  const agents = homesAgents(open);
  assert.ok(agents.length >= 10);
  assert.ok(agents.some((agent) => /RE\/MAX Bastrop/i.test(agent.name)));
  assert.ok(agents.every((agent) => agent.pageHref.startsWith('/directory')));
  assert.equal(agents.some((agent) => /Hunt Communities|Perry Homes|PlaceMKR/i.test(agent.name)), false);
});
