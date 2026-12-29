import assert from 'node:assert/strict';
import test from 'node:test';
import { matchSiteSearch } from './siteSearch.ts';
import { buildSiteSearchIndex, pageSearchItems } from './siteSearchIndex.ts';

const formatDate = (date: Date) => date.toISOString().slice(0, 10);

test('the page index includes key site pages and town hubs', () => {
  const pages = pageSearchItems();
  const hrefs = pages.map((page) => page.href);
  assert.ok(hrefs.includes('/weather'));
  assert.ok(hrefs.includes('/guides'));
  assert.ok(hrefs.includes('/topics'));
  assert.ok(hrefs.includes('/directory'));
  assert.ok(hrefs.includes('/gas'));
  assert.ok(hrefs.includes('/pollen'));
  assert.ok(hrefs.includes('/grid'));
  assert.ok(hrefs.includes('/vote'));
  assert.ok(hrefs.includes('/bastrop'));
  assert.equal(pages.every((page) => page.kind === 'Page'), true);
});

test('the built index covers news, events, guides, directory, notices, and services', () => {
  const index = buildSiteSearchIndex({
    formatDate,
    news: [
      {
        id: 'whataburger-bastrop-reopens-dec-8-sh-71',
        data: {
          title: 'Whataburger reopens on SH 71',
          description: 'The Bastrop Whataburger is open again.',
          place: 'Bastrop',
          pubDate: new Date('2026-12-08T12:00:00Z'),
        },
      },
    ],
    events: [
      {
        id: 'boo-bash',
        data: {
          title: 'Boo Bash',
          summary: 'Halloween night on Main Street.',
          venue: 'Fisherman Park',
          city: 'Bastrop',
          category: 'family',
          start: new Date('2026-10-31T23:00:00Z'),
        },
      },
    ],
    guides: [
      {
        id: 'moving-to-bastrop-county',
        data: {
          title: 'Moving to Bastrop County',
          description: 'A practical start for people settling in.',
          towns: ['Bastrop', 'Elgin'],
        },
      },
    ],
    updates: [
      {
        id: 'outdoor-burning-status',
        data: {
          title: 'Outdoor burning status',
          description: 'The county burn rules.',
          agency: 'Bastrop County',
          pubDate: new Date('2026-12-01T12:00:00Z'),
        },
      },
    ],
    decisions: [
      {
        id: '2026-10-26',
        data: {
          title: 'Commissioners court, October 26',
          description: 'Road and budget votes.',
          meetingDate: '2026-10-26',
        },
      },
    ],
    social: [
      {
        id: '2026-11-03-dog-found-mcdade',
        data: {
          title: 'Dog found in McDade',
          summary: 'A neighbor posted a found dog.',
          group: 'McDade neighbors',
          city: 'McDade',
          pubDate: new Date('2026-11-03T12:00:00Z'),
        },
      },
    ],
    directory: [
      {
        name: 'Lost Pines Toyota',
        category: 'Auto dealer',
        town: 'Bastrop',
        href: '/lostpines',
        summary: 'Toyota dealer in Bastrop.',
      },
    ],
    services: [
      {
        name: 'Bastrop County Sheriff',
        detail: 'Law enforcement for the county',
        phone: '(512) 549-5100',
        group: 'Emergency and law enforcement',
      },
    ],
  });

  assert.equal(matchSiteSearch(index, 'whataburger').results[0]?.kind, 'News');
  assert.equal(matchSiteSearch(index, 'boo bash').results[0]?.href, '/events/boo-bash');
  assert.equal(matchSiteSearch(index, 'moving to bastrop county').results[0]?.kind, 'Guide');
  assert.equal(matchSiteSearch(index, 'lost pines toyota').results[0]?.href, '/lostpines');
  assert.equal(matchSiteSearch(index, 'outdoor burning').results[0]?.kind, 'Notice');
  assert.equal(matchSiteSearch(index, 'commissioners court october').results[0]?.kind, 'Court');
  assert.equal(matchSiteSearch(index, 'dog found mcdade').results[0]?.kind, 'Social');
  assert.equal(matchSiteSearch(index, 'sheriff').results[0]?.href, '/phone-numbers');
  assert.equal(matchSiteSearch(index, 'gas prices').results[0]?.href, '/gas');
});
