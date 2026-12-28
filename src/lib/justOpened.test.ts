import assert from 'node:assert/strict';
import test from 'node:test';
import snapshot from '../data/just-opened/2026-12-01.json' with { type: 'json' };
import snapshotDec14 from '../data/just-opened/2026-12-14.json' with { type: 'json' };
import snapshotDec21 from '../data/just-opened/2026-12-21.json' with { type: 'json' };
import snapshotDec28 from '../data/just-opened/2026-12-28.json' with { type: 'json' };
import {
  directoryHrefFor,
  justOpenedPathWithEntries,
  newestJustOpenedStoryHref,
  newestOpened,
  openedDateLabel,
  parseOpenedDate,
  recentJustOpened,
} from './justOpened.ts';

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

test('the Dec. 14 card is the Elgin 7 Brew opening, and the story link is the newest just-opened article', () => {
  const card = newestOpened(snapshotDec14);
  assert.deepEqual(
    card.map((item) => item.name),
    ['7 Brew Coffee (Elgin)'],
  );
  assert.equal(card[0].town, 'Elgin');
  assert.equal(card[0].openedDate, '2026-12-07');
  assert.equal(card[0].directoryHref, '');
  const picked = justOpenedPathWithEntries([
    { path: '/src/data/just-opened/2026-12-14.json', entries: snapshotDec14.entries },
    { path: '/src/data/just-opened/2026-12-07.json', entries: [] },
    { path: '/src/data/just-opened/2026-12-01.json', entries: [{ name: 'Café Duende' }] },
  ]);
  assert.equal(picked, '/src/data/just-opened/2026-12-14.json');
  assert.equal(
    newestJustOpenedStoryHref([
      { id: 'just-opened-in-bastrop-county', pubDate: new Date('2026-12-01T20:25:00-06:00'), tags: ['just-opened'] },
      {
        id: '7-brew-coffee-elgin-highway-290-opened-dec-7-2026',
        pubDate: new Date('2026-12-14T08:00:00-06:00'),
        tags: ['just-opened', 'business', 'elgin'],
      },
      { id: 'later-other', pubDate: new Date('2026-12-15T08:00:00-06:00'), tags: ['business'] },
    ]),
    '/news/7-brew-coffee-elgin-highway-290-opened-dec-7-2026',
  );
});

test('the homepage card lists every opening from the last 30 days, newest first', () => {
  const now = new Date('2026-12-28T12:00:00-06:00');
  const card = recentJustOpened([snapshot, snapshotDec14, snapshotDec21, snapshotDec28], now);
  assert.deepEqual(
    card.map((item) => item.name),
    ['Whataburger', '7 Brew Coffee (Elgin)'],
  );
  assert.equal(card[0].openedDate, '2026-12-08');
  assert.equal(card[0].town, 'Bastrop');
  assert.equal(card[1].openedDate, '2026-12-07');
  assert.equal(parseOpenedDate('Reopened Tuesday, December 8, 2026, at 11 a.m.'), '2026-12-08');
  assert.equal(parseOpenedDate('Opened Oct. 12, 2026'), '2026-10-12');
  assert.equal(openedDateLabel('2026-12-07'), 'Dec. 7');
  const older = recentJustOpened([snapshot], new Date('2026-11-05T12:00:00-06:00'));
  assert.equal(older.some((item) => item.name === 'Café Duende'), true);
  assert.equal(older.some((item) => item.name === '7 Brew Coffee (Elgin)'), false);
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

test('the Dec. 21 scan has no new openings, so last week\'s card stays', () => {
  assert.equal(snapshotDec21.entries.length, 0);
  assert.equal(snapshotDec21.published, false);
  const picked = justOpenedPathWithEntries([
    { path: '/src/data/just-opened/2026-12-21.json', entries: snapshotDec21.entries },
    { path: '/src/data/just-opened/2026-12-14.json', entries: snapshotDec14.entries },
    { path: '/src/data/just-opened/2026-12-07.json', entries: [] },
    { path: '/src/data/just-opened/2026-12-01.json', entries: [{ name: 'Café Duende' }] },
  ]);
  assert.equal(picked, '/src/data/just-opened/2026-12-14.json');
  assert.equal(
    newestJustOpenedStoryHref([
      { id: 'just-opened-in-bastrop-county', pubDate: new Date('2026-12-01T20:25:00-06:00'), tags: ['just-opened'] },
      {
        id: '7-brew-coffee-elgin-highway-290-opened-dec-7-2026',
        pubDate: new Date('2026-12-14T08:00:00-06:00'),
        tags: ['just-opened', 'business', 'elgin'],
      },
    ]),
    '/news/7-brew-coffee-elgin-highway-290-opened-dec-7-2026',
  );
});

test('the Dec. 28 scan has no new openings, so last week\'s card stays', () => {
  assert.equal(snapshotDec28.entries.length, 0);
  assert.equal(snapshotDec28.published, false);
  const picked = justOpenedPathWithEntries([
    { path: '/src/data/just-opened/2026-12-28.json', entries: snapshotDec28.entries },
    { path: '/src/data/just-opened/2026-12-21.json', entries: snapshotDec21.entries },
    { path: '/src/data/just-opened/2026-12-14.json', entries: snapshotDec14.entries },
    { path: '/src/data/just-opened/2026-12-07.json', entries: [] },
    { path: '/src/data/just-opened/2026-12-01.json', entries: [{ name: 'Café Duende' }] },
  ]);
  assert.equal(picked, '/src/data/just-opened/2026-12-14.json');
  assert.equal(
    newestJustOpenedStoryHref([
      { id: 'just-opened-in-bastrop-county', pubDate: new Date('2026-12-01T20:25:00-06:00'), tags: ['just-opened'] },
      {
        id: '7-brew-coffee-elgin-highway-290-opened-dec-7-2026',
        pubDate: new Date('2026-12-14T08:00:00-06:00'),
        tags: ['just-opened', 'business', 'elgin'],
      },
    ]),
    '/news/7-brew-coffee-elgin-highway-290-opened-dec-7-2026',
  );
});
