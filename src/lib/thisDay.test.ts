import assert from 'node:assert/strict';
import test from 'node:test';
import { pinnedLeadHref } from './frontPage.ts';
import { THIS_DAY_THREAD, thisDayImage, thisDayWhen } from './thisDay.ts';

const day = (iso: string) => new Date(iso);

test('a this-day story does not become the homepage lead', () => {
  const href = pinnedLeadHref([
    { id: 'history', data: { pubDate: day('2026-12-11T04:00:00-06:00'), thread: THIS_DAY_THREAD } },
    { id: 'daily', data: { pubDate: day('2026-12-10T05:30:00-06:00'), lead: true } },
  ]);
  assert.equal(href, '/news/daily');
});

test('the card date is the first frontmatter stat that names a year', () => {
  const when = thisDayWhen({
    data: {
      stats: [
        { value: 'Dec. 11, 1835' },
        { value: 'Dec. 9, 1844' },
      ],
      answer: 'On Dec. 11, 1835, Gen. Edward Burleson signed the terms.',
    },
  });
  assert.equal(when, 'Dec. 11, 1835');
});

test('a missing card image falls back to the story hero', () => {
  const cards = new Set(['this-day-in-bastrop-county-history-dec-11-2026']);
  assert.equal(
    thisDayImage('this-day-in-bastrop-county-history-dec-11-2026', '/images/news/hero.jpg', cards),
    '/images/this-day/this-day-in-bastrop-county-history-dec-11-2026-card.jpg',
  );
  assert.equal(thisDayImage('not-a-real-day', '/images/news/hero.jpg', new Set()), '/images/news/hero.jpg');
});
