import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  yearInReviewAnswer,
  yearInReviewFaqs,
  yearInReviewShareImage,
  yearInReviewTopStories,
  yearInReviewTraffic,
  yearInReviewWatch,
} from './yearInReview2026.ts';

const newsDir = new URL('../content/news/', import.meta.url);
const publicDir = new URL('../../public/', import.meta.url);

function storyFile(slug: string) {
  const dir = newsDir.pathname;
  const match = readdirSync(dir).find((name) => name === `${slug}.md` || name === `${slug}.mdx`);
  assert.ok(match, `missing story file for ${slug}`);
  return readFileSync(join(dir, match), 'utf8');
}

test('the 2026 most-read list keeps the verified GA4 counts and published stories', () => {
  assert.equal(yearInReviewTopStories.length, 10);
  assert.deepEqual(
    yearInReviewTopStories.map((story) => story.views),
    [195, 155, 126, 125, 113, 105, 104, 101, 99, 98],
  );
  assert.equal(yearInReviewTraffic.november, 5302);
  assert.equal(yearInReviewTraffic.december, 13053);
  for (const item of yearInReviewTopStories) {
    const source = storyFile(item.slug);
    assert.match(source, /^title:/m);
    assert.match(source, /^image:.*\/images\/news\//m);
    const image = source.match(/^image:\s*"?(\/images\/news\/[^"\n]+)"?/m)?.[1];
    assert.ok(image, `${item.slug} is missing an image path`);
    assert.equal(existsSync(new URL(`.${image}`, publicDir)), true, `${image} is missing`);
  }
});

test('the 2027 watch list links published coverage and keeps Pacifico off the Jan. 22 deadline', () => {
  assert.equal(yearInReviewWatch.length, 4);
  for (const item of yearInReviewWatch) {
    storyFile(item.slug);
    for (const related of item.related) storyFile(related.slug);
  }
  const tceq = yearInReviewWatch.find((item) => item.id === 'tceq');
  assert.ok(tceq);
  assert.match(tceq.summary, /does not apply to Pacifico/);
  assert.equal(
    tceq.dates.some((date) => date.label.includes('Jan. 22') && /does not apply to Pacifico/.test(date.detail)),
    true,
  );
  const jackson = yearInReviewWatch.find((item) => item.id === 'jackson');
  assert.equal(jackson?.dates.some((date) => date.href === '/events/swearing-in-ceremony-2027-01-04'), true);
});

test('the year-in-review share image and answer block stay on the page contract', () => {
  assert.equal(existsSync(new URL(`.${yearInReviewShareImage}`, publicDir)), true);
  const page = readFileSync(new URL('../pages/2026.astro', import.meta.url), 'utf8');
  assert.match(page, /yearInReviewShareImage/);
  assert.match(page, /faqPage\(yearInReviewPath, yearInReviewFaqs\)/);
  assert.match(page, /<SummaryBox>/);
  assert.ok(page.indexOf('<SummaryBox>') > page.indexOf('most-read'));
  assert.match(yearInReviewAnswer, /195 views/);
  assert.match(yearInReviewAnswer, /Jan\. 4/);
  assert.ok(yearInReviewAnswer.length < 500);
  assert.equal(yearInReviewFaqs.length >= 1, true);
  assert.doesNotMatch(page, /prefers-color-scheme:\s*dark/);
});
