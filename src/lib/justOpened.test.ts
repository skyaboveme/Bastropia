import assert from 'node:assert/strict';
import test from 'node:test';
import snapshot from '../data/just-opened/2026-12-01.json' with { type: 'json' };
import { directoryHrefFor, newestOpened } from './justOpened.ts';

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
