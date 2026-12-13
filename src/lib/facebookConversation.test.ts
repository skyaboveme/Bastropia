import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { BASTROPIA_FACEBOOK, facebookConversationHref, facebookShareHref, facebookStoryLink } from './facebookConversation.ts';

test('Bastropia Facebook buttons open the page, including when a story stored a post URL', () => {
  assert.equal(facebookConversationHref(undefined), BASTROPIA_FACEBOOK);
  assert.equal(facebookConversationHref(''), BASTROPIA_FACEBOOK);
  assert.equal(facebookConversationHref('   '), BASTROPIA_FACEBOOK);
  assert.equal(
    facebookConversationHref('https://www.facebook.com/122110733901525900/posts/122115092277525900'),
    BASTROPIA_FACEBOOK,
  );
  assert.equal(
    facebookConversationHref('https://facebook.com/1316227381581319_122117808255525900'),
    BASTROPIA_FACEBOOK,
  );
});

test('story follow buttons use the page, and share uses the canonical URL', () => {
  const post = 'https://www.facebook.com/bastropia/posts/123';
  assert.deepEqual(facebookStoryLink(post), { href: BASTROPIA_FACEBOOK, label: 'Follow us on Facebook' });
  assert.deepEqual(facebookStoryLink(undefined), { href: BASTROPIA_FACEBOOK, label: 'Follow us on Facebook' });
  assert.deepEqual(facebookStoryLink('  '), { href: BASTROPIA_FACEBOOK, label: 'Follow us on Facebook' });
  const story = 'https://bastropia.com/news/friday-night';
  assert.equal(
    facebookShareHref(story),
    'https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fbastropia.com%2Fnews%2Ffriday-night',
  );
});

test('the page id and publisher tag are in the layout, and Follow us is the last homepage block', () => {
  const layout = readFileSync(new URL('../layouts/BaseLayout.astro', import.meta.url), 'utf8');
  assert.match(layout, /property="fb:pages" content=\{facebookPageId\}/);
  assert.match(layout, /property="article:publisher" content=\{facebookPage\}/);
  const home = readFileSync(new URL('../pages/index.astro', import.meta.url), 'utf8');
  const footer = readFileSync(new URL('../components/Footer.astro', import.meta.url), 'utf8');
  assert.ok(home.lastIndexOf('desk-tools') < home.lastIndexOf('home-follow'));
  assert.match(home, /href=\{facebookPage\}/);
  assert.match(footer, />Facebook Page</);
  assert.doesNotMatch(footer, /groups\/bastropia/);
  assert.match(footer, /<PreferredSource/);
});

test('story pages drop the Google badge and keep large Facebook actions', () => {
  const story = readFileSync(new URL('../pages/news/[id].astro', import.meta.url), 'utf8');
  const footer = readFileSync(new URL('../components/Footer.astro', import.meta.url), 'utf8');
  assert.doesNotMatch(story, /PreferredSource/);
  assert.match(footer, /<PreferredSource/);
  assert.match(story, /label="Share on Facebook"/);
  assert.match(story, /label=\{facebookStory\.label\}/);
  assert.match(story, /FacebookAction/);
  const action = readFileSync(new URL('../components/FacebookAction.astro', import.meta.url), 'utf8');
  assert.match(action, /class="fb-action-mark"/);
  assert.match(action, /fb-action-line/);
});
