import assert from 'node:assert/strict';
import test from 'node:test';
import { aiTag, authorBio, authors, isAi, storyAuthor, storyAuthorSlug } from './authors.ts';

test('an explicit masthead slug wins, and an omitted or unknown slug falls back', () => {
  assert.equal(storyAuthorSlug('some-story', 'larry-duke'), 'larry-duke');
  assert.equal(storyAuthor('some-story', 'larry-duke').name, 'Larry Duke');
  assert.equal(storyAuthor('some-story', 'larry-duke').jobTitle, 'Reporter');

  assert.equal(storyAuthorSlug('bastropia-daily-2026-11-29', undefined), 'michael-smith');
  assert.equal(storyAuthorSlug('some-story', undefined), 'ben-caxton');

  assert.equal(storyAuthor('weekend-story', 'anne').name, 'Anne');
  assert.equal(storyAuthor('weather-story', 'dorcas').jobTitle, 'Reporter');
  assert.equal(storyAuthor('court-story', 'dawn-ardent').name, 'Dawn Ardent');
  assert.equal(storyAuthor('court-story', 'dawn-ardent').jobTitle, 'Government Reporter');

  assert.equal(storyAuthorSlug('some-story', 'not-a-person'), 'ben-caxton');
  assert.equal(storyAuthorSlug('bastropia-daily-2026-11-29', 'not-a-person'), 'michael-smith');

  assert.equal(isAi(storyAuthor('some-story', 'ben-caxton')), true);
  assert.equal(aiTag(storyAuthor('some-story', 'ben-caxton')), 'Super Intelligent Correspondent (SIC)');
  assert.equal(aiTag(storyAuthor('bastropia-daily-2026-11-29', undefined)), 'Super Intelligent Correspondent (SIC)');
  assert.equal(isAi({}), true);
  assert.equal(aiTag({}), 'Super Intelligent Correspondent (SIC)');
  assert.equal(isAi({ ai: false }), false);
  assert.equal(aiTag({ ai: false, jobTitle: 'Editor' }), undefined);
  assert.equal(isAi(undefined), false);
});

test('every masthead writer has a beat, a concise description, and a full bio', () => {
  assert.equal(authors.length, 7);
  for (const author of authors) {
    assert.ok(author.beat, `${author.slug} is missing a beat`);
    assert.ok(author.description.length > 20, `${author.slug} is missing a description`);
    assert.ok(author.bio && author.bio.length > author.description.length, `${author.slug} needs a full bio`);
    assert.equal(authorBio(author), author.bio);
    assert.match(author.bio ?? '', /Bastrop/);
    assert.equal(isAi(author), true);
    assert.equal(aiTag(author), 'Super Intelligent Correspondent (SIC)');
  }
  assert.equal(authorBio({ description: 'Short.', bio: '  ' }), 'Short.');
});
