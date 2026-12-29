import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const root = process.cwd();
const dir = join(root, 'public/badge');

const files = [
  'featured-on-bastropia.svg',
  'featured-on-bastropia.png',
  'featured-on-bastropia@2x.png',
  'featured-on-bastropia-dark.svg',
  'featured-on-bastropia-dark.png',
  'featured-on-bastropia-dark@2x.png',
  'featured-on-bastropia-square.svg',
  'featured-on-bastropia-square.png',
  'featured-on-bastropia-square@2x.png',
  'featured-on-bastropia-square-dark.svg',
  'featured-on-bastropia-square-dark.png',
  'featured-on-bastropia-square-dark@2x.png',
];

test('featured badge files stay at the permanent public URLs', () => {
  for (const name of files) {
    assert.equal(existsSync(join(dir, name)), true, `${name} is missing`);
  }
});

test('badge SVGs outline the wording and keep the accessible name', () => {
  for (const name of files.filter((file) => file.endsWith('.svg'))) {
    const svg = readFileSync(join(dir, name), 'utf8');
    assert.match(svg, /aria-label="Featured on Bastropia"/);
    assert.match(svg, /<title>Featured on Bastropia<\/title>/);
    assert.equal(svg.includes('<text'), false, `${name} still has live text`);
    assert.match(svg, /<path /);
    assert.match(svg, /data:image\/png;base64,/);
  }
});

test('the badge page snippets use absolute followed links and the required alt text', () => {
  const page = readFileSync(join(root, 'src/pages/badge.astro'), 'utf8');
  assert.match(page, /\$\{origin\}\/badge\/featured-on-bastropia\.svg/);
  assert.match(page, /const origin = 'https:\/\/bastropia.com'/);
  assert.match(page, /alt="Featured on Bastropia"/);
  assert.match(page, /href="\$\{home\}"/);
  assert.equal(/<a\b[^>]*\brel=["'][^"']*nofollow/i.test(page), false);
  assert.match(page, /Featured on Bastropia<\/a>/);
  assert.match(page, /SummaryBox/);
});
