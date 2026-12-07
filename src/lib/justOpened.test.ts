import assert from 'node:assert/strict';
import test from 'node:test';
import snapshot from '../data/just-opened/2026-12-01.json' with { type: 'json' };
import { directoryHrefFor, justOpenedPathWithEntries, newestOpened } from './justOpened.ts';

test('the card is the four newest confirmed openings, without Howdy, Yoli, or a relocation', () => {
  const names = snapshot.entries.map((entry: { name: string }) => entry.name);
  assert.equal(names.includes('Howdy'), false);
  assert.equal(names.includes("Yoli's Tacos Y Mas"), false);
  const card = newestOpened(snapshot);
  assert.deepEqual(
    card.map((item) => item.name),
    [
      'Café Duende',
      'Mr. Brew Coffee',
      'Wound Care America (Advanced Wound Care Center)',
      "Lupita's Kitchen Bar & Grill (887 SH 21)",
    ],
  );
  assert.equal(card[1].directoryHref, '/directory/mr-brew-coffee');
  assert.equal(card[2].directoryHref, '/directory/wound-care-america-llc');
  assert.equal(card[0].directoryHref, '');
  assert.equal(card[3].directoryHref, '');
  assert.equal(directoryHrefFor('Scooter\'s Coffee'), '/directory/scooter-s-coffee');
  assert.equal(directoryHrefFor('Whataburger'), '');
  assert.equal(directoryHrefFor("McDonald's (Sendero)"), '');
});

test('an empty-entries week falls back to the newest file that has entries', () => {
  const picked = justOpenedPathWithEntries([
    { path: '/src/data/just-opened/2026-12-07.json', entries: [] },
    { path: '/src/data/just-opened/2026-12-01.json', entries: [{ name: 'Café Duende' }] },
    { path: '/src/data/just-opened/2026-11-24.json', entries: [{ name: 'Older' }] },
    { path: '/src/data/just-opened/README.md', entries: [{ name: 'Skip' }] },
    { path: '/src/data/just-opened/2026-02-31.json', entries: [{ name: 'Bad date' }] },
  ]);
  assert.equal(picked, '/src/data/just-opened/2026-12-01.json');
});
