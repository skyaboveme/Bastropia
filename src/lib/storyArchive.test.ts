import assert from 'node:assert/strict';
import test from 'node:test';
import { buildStoryArchive, classifyStoryType, weekStartKey, type ArchiveStoryInput } from './storyArchive.ts';

function story(partial: Partial<ArchiveStoryInput> & Pick<ArchiveStoryInput, 'id' | 'title'>): ArchiveStoryInput {
  return {
    description: partial.description ?? partial.title,
    place: partial.place ?? 'Bastrop',
    pubDate: partial.pubDate ?? new Date('2026-12-01T15:00:00Z'),
    tags: partial.tags,
    thread: partial.thread,
    threadTitle: partial.threadTitle,
    ...partial,
  };
}

test('a daily roundup stays a daily even when the headline names another thread', () => {
  const daily = story({
    id: 'bastropia-daily-2026-12-08',
    title: 'Bastropia Daily, Tuesday, Dec. 8: a weekend guide and Whataburger’s reopening day',
    thread: 'community-events',
    threadTitle: 'Community events',
    tags: ['whataburger', 'events'],
  });
  assert.equal(classifyStoryType(daily), 'daily');
  const archive = buildStoryArchive([
    daily,
    story({ id: 'whataburger-a', title: 'Whataburger reopens Dec. 8', thread: 'whataburger-bastrop', threadTitle: 'Bastrop Whataburger', pubDate: new Date('2026-12-03T15:00:00Z') }),
    story({ id: 'whataburger-b', title: 'Whataburger is open on SH 71', thread: 'whataburger-bastrop', pubDate: new Date('2026-12-08T15:00:00Z') }),
  ]);
  const card = archive.threads.find((item) => item.id === 'whataburger-bastrop');
  assert.deepEqual(card?.stories.map((item) => item.id), ['whataburger-a', 'whataburger-b']);
  assert.equal(card?.href, '/news/topic/whataburger-bastrop');
});

test('county tax bills are taxes, and an ISD rate vote is schools', () => {
  assert.equal(
    classifyStoryType(story({
      id: 'tax-bills',
      title: "Bastrop County's 2026 property tax bills are in the mail",
      tags: ['county-government', 'taxes', 'bastrop-isd'],
    })),
    'taxes',
  );
  assert.equal(
    classifyStoryType(story({
      id: 'isd-rate',
      title: 'Bastrop ISD sets its 2026-27 tax rate after voters said no',
      tags: ['school-board', 'bastrop-isd', 'taxes'],
    })),
    'schools',
  );
});

test('a holiday guide that mentions a bridge is an event, and the bridge project is a road story', () => {
  assert.equal(
    classifyStoryType(story({
      id: 'holiday-week',
      title: 'Holiday week in Bastrop County: the Old Iron Bridge reopens Thursday',
      tags: ['events', 'holidays'],
    })),
    'events',
  );
  assert.equal(
    classifyStoryType(story({
      id: 'bridge',
      title: "Bastrop's Old Iron Bridge will reopen Dec. 3 after an $11 million rehab",
    })),
    'roads',
  );
  assert.equal(
    classifyStoryType(story({
      id: 'lights',
      title: "Bastrop lights its Christmas tree Friday, and River of Lights opens",
      tags: ['events', 'holidays'],
    })),
    'events',
  );
});

test('data-center tax talks stay with data centers, and a forecast is weather', () => {
  assert.equal(
    classifyStoryType(story({
      id: 'edge',
      title: 'Bastrop County to talk EdgeConneX tax breaks Monday',
      tags: ['county-government', 'data-centers', 'taxes'],
    })),
    'data-centers',
  );
  assert.equal(
    classifyStoryType(story({
      id: 'freeze',
      title: 'A freezing start to Thanksgiving, then a warmer, windy weekend',
      tags: ['weather', 'freeze', 'forecast'],
    })),
    'weather',
  );
});

test('weeks start Monday, empty weeks stay in the cadence, and counts add up', () => {
  const archive = buildStoryArchive([
    story({ id: 'a', title: 'Monday story', pubDate: new Date('2026-11-02T18:00:00Z') }),
    story({ id: 'b', title: 'Two weeks later', pubDate: new Date('2026-11-16T18:00:00Z') }),
  ]);
  assert.equal(weekStartKey(new Date('2026-11-08T18:00:00Z')), '2026-11-02');
  assert.equal(weekStartKey(new Date('2026-12-06T18:00:00Z')), '2026-11-30');
  assert.deepEqual(archive.weeks.map((week) => [week.key, week.count]), [
    ['2026-11-02', 1],
    ['2026-11-09', 0],
    ['2026-11-16', 1],
  ]);
  assert.equal(archive.weeks.reduce((sum, week) => sum + week.count, 0), archive.total);
  assert.equal(archive.types.reduce((sum, type) => sum + type.count, 0), archive.total);
  assert.equal(archive.months[0]?.key, '2026-11');
});

test('a thread lists stories oldest first and a single story is not an ongoing thread', () => {
  const archive = buildStoryArchive([
    story({ id: 'new', title: 'Bastrop Bears play Friday', pubDate: new Date('2026-11-20T18:00:00Z') }),
    story({ id: 'old', title: 'Bastrop Bears win', pubDate: new Date('2026-11-14T18:00:00Z') }),
    story({ id: 'only', title: 'Bastrop County faith map', tags: ['religion', 'faith'], pubDate: new Date('2026-12-06T18:00:00Z') }),
  ]);
  const bears = archive.threads.find((item) => item.id === 'bastrop-bears');
  assert.deepEqual(bears?.stories.map((item) => item.id), ['old', 'new']);
  assert.equal(archive.threads.some((item) => item.id === 'religion'), false);
  assert.equal(archive.threadCount, archive.threads.length);
  assert.ok(archive.types.some((item) => item.id === 'religion' && item.count === 1));
});
