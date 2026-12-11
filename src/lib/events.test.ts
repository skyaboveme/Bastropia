import assert from 'node:assert/strict';
import test from 'node:test';
import { dedupeListings, eventsInWindow, featuredRuns, filterEvents, groupEventsByDay, listWindow, nextNotableEvent, sortFeaturedFirst, type ListedEvent } from './events.ts';

function event(overrides: Partial<ListedEvent['data']> & { id?: string } = {}): ListedEvent {
  const { id = 'market', ...data } = overrides;
  return {
    id,
    collection: 'events',
    data: {
      title: 'Market',
      summary: 'Short note',
      start: new Date('2026-11-22T18:00:00Z'),
      schedule: 'timed',
      city: 'Bastrop',
      venue: 'Fisherman Park',
      category: 'markets',
      cost: 'Free',
      tier: 'community',
      ...data,
    },
  } as ListedEvent;
}

test('dedupe keeps the fuller listing and a different venue', () => {
  const thin = event({ id: 'thin', summary: 'Short note' });
  const full = event({
    id: 'full',
    summary: 'Food stalls along the river with live music all morning.',
  });
  const other = event({
    id: 'library',
    title: 'Market',
    summary: 'Books',
    venue: 'Public Library',
  });
  const kept = dedupeListings([thin, full, other]);
  assert.deepEqual(kept.map((item) => item.id), ['full', 'library']);
});

test('dedupe of a few hundred distinct listings stays well under a second', () => {
  const events = Array.from({ length: 400 }, (_, index) =>
    event({
      id: `event-${index}`,
      title: `Listing ${index}`,
      start: new Date(Date.UTC(2026, 10, 22, 12, index % 50)),
      venue: `Venue ${index}`,
    }),
  );
  const started = performance.now();
  const kept = dedupeListings(events);
  const elapsed = performance.now() - started;
  assert.equal(kept.length, 400);
  assert.ok(elapsed < 1000, `dedupe took ${elapsed.toFixed(0)}ms`);
});

test('featured listings stay ahead of earlier events, including after a time sort', () => {
  const early = event({ id: 'early', title: 'Morning market', start: new Date('2026-12-11T15:00:00Z') });
  const scream = event({
    id: 'scream',
    title: 'Scream Hollow Twisted Christmas',
    start: new Date('2026-12-11T01:00:00Z'),
    tier: 'spotlight',
    featured: true,
    bccTier: 'featured',
  });
  const laterPlain = event({
    id: 'later',
    title: 'Saturday concert',
    start: new Date('2026-12-12T01:00:00Z'),
  });
  const premium = event({
    id: 'premium',
    title: 'Premium night',
    start: new Date('2026-12-13T01:00:00Z'),
    bccTier: 'premium',
  });
  const pinned = event({
    id: 'pinned',
    title: 'Pinned lunch',
    start: new Date('2026-12-12T18:00:00Z'),
    pinned: true,
  });
  const ordered = sortFeaturedFirst([early, laterPlain, premium, scream, pinned]);
  assert.deepEqual(ordered.map((item) => item.id), ['scream', 'pinned', 'premium', 'early', 'later']);

  const filtered = filterEvents([laterPlain, scream, early], { when: 'all' }, new Date('2026-12-01T12:00:00Z'));
  assert.deepEqual(filtered.map((item) => item.id), ['scream', 'early', 'later']);
});

test('every featured event is one strip card, including a single day', () => {
  const scream = (id: string, start: string) =>
    event({
      id,
      title: 'Scream Hollow Twisted Christmas',
      venue: 'Scream Hollow',
      city: 'Smithville',
      featured: true,
      start: new Date(start),
    });
  const friday = scream('fri-11', '2026-12-11T18:00:00-06:00');
  const saturday = scream('sat-12', '2026-12-12T18:00:00-06:00');
  const nextFriday = scream('fri-18', '2026-12-18T18:00:00-06:00');
  const nextSaturday = scream('sat-19', '2026-12-19T18:00:00-06:00');
  const oneNight = event({
    id: 'once',
    title: 'One night market',
    featured: true,
    start: new Date('2026-12-11T18:00:00-06:00'),
  });
  const plain = event({ id: 'plain', title: 'Scream Hollow Twisted Christmas', venue: 'Scream Hollow', city: 'Smithville', start: new Date('2026-12-13T18:00:00-06:00') });
  const runs = featuredRuns([friday, saturday, nextFriday, nextSaturday, oneNight, plain]);
  assert.equal(runs.length, 2);
  const screamRun = runs.find((run) => run.events[0].data.title.startsWith('Scream'));
  const onceRun = runs.find((run) => run.events[0].id === 'once');
  assert.equal(screamRun?.range, 'Fri & Sat through Dec 19');
  assert.deepEqual(screamRun?.events.map((item) => item.id), ['fri-11', 'sat-12', 'fri-18', 'sat-19']);
  assert.equal(onceRun?.range, 'Dec 11');
  assert.deepEqual(onceRun?.events.map((item) => item.id), ['once']);

  const span = event({
    id: 'span',
    title: 'Holiday market',
    featured: true,
    start: new Date('2026-12-11T10:00:00-06:00'),
    end: new Date('2026-12-13T18:00:00-06:00'),
  });
  assert.equal(featuredRuns([span])[0].range, 'Dec 11–13');
  assert.equal(featuredRuns([plain]).length, 0);
});

test('slim mentions share one day heading with that date, and a mention-only date is a single section', () => {
  const scream = (id: string, start: string) =>
    event({
      id,
      title: 'Scream Hollow Twisted Christmas',
      venue: 'Scream Hollow',
      city: 'Smithville',
      featured: true,
      start: new Date(start),
    });
  const fridayMention = scream('scream-11', '2026-12-11T18:00:00-06:00');
  const saturdayOnly = scream('scream-12', '2026-12-12T18:00:00-06:00');
  const fridayMarket = event({
    id: 'market-11',
    title: 'Friday market',
    start: new Date('2026-12-11T16:00:00-06:00'),
  });
  const laterConcert = event({
    id: 'concert-18',
    title: 'Choir',
    start: new Date('2026-12-18T19:00:00-06:00'),
  });
  const ordered = sortFeaturedFirst([fridayMarket, saturdayOnly, laterConcert, fridayMention]);
  const mention = (item: ListedEvent) => Boolean(item.data.featured);
  const groups = groupEventsByDay(ordered, mention);

  assert.deepEqual(
    groups.map((group) => group.key),
    ['2026-12-11', '2026-12-12', '2026-12-18'],
  );
  assert.equal(new Set(groups.map((group) => group.label)).size, groups.length);

  const friday = groups[0];
  assert.deepEqual(friday.mentions.map((item) => item.id), ['scream-11']);
  assert.deepEqual(friday.posters.map((item) => item.id), ['market-11']);

  const saturday = groups[1];
  assert.deepEqual(saturday.mentions.map((item) => item.id), ['scream-12']);
  assert.deepEqual(saturday.posters, []);

  assert.deepEqual(groups[2].mentions, []);
  assert.deepEqual(groups[2].posters.map((item) => item.id), ['concert-18']);
});

test('a list page is 45 days and the next page continues', () => {
  const first = listWindow(1, '2026-11-22');
  const second = listWindow(2, '2026-11-22');
  assert.equal(first.start, '2026-11-22');
  assert.equal(first.end, '2027-01-06');
  assert.equal(second.start, '2027-01-06');
  assert.equal(second.end, '2027-02-20');

  const early = event({ id: 'early', start: new Date('2026-11-22T18:00:00-06:00') });
  const late = event({ id: 'late', title: 'Later', start: new Date('2027-02-01T18:00:00-06:00') });
  assert.deepEqual(eventsInWindow([early, late], first.start, first.end).map((item) => item.id), ['early']);
  assert.deepEqual(eventsInWindow([early, late], second.start, second.end).map((item) => item.id), ['late']);
});

test('the next town event is the soonest featured listing, otherwise the soonest', () => {
  const soon = event({ id: 'soon', title: 'Yard sale', start: new Date('2026-12-12T15:00:00Z'), tier: 'community' });
  const laterFeatured = event({ id: 'fest', title: 'Festival', start: new Date('2026-12-13T15:00:00Z'), tier: 'featured' });
  const picked = nextNotableEvent([soon, laterFeatured]);
  assert.equal(picked?.id, 'fest');
  assert.equal(nextNotableEvent([soon])?.id, 'soon');
});
