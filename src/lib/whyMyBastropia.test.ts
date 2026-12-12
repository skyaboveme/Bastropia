import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { pageHubs } from './crawlSitemap.ts';
import { directoryTowns } from '../data/taxonomy.ts';
import { powerCompanies, schoolDistricts } from './memberProfile.ts';

const page = readFileSync(new URL('../pages/why-my-bastropia.astro', import.meta.url), 'utf8');
const members = readFileSync(new URL('../pages/members.astro', import.meta.url), 'utf8');
const footer = readFileSync(new URL('../components/Footer.astro', import.meta.url), 'utf8');

test('the explainer stays on the real My Bastropia choices', () => {
  assert.match(page, /directoryTowns/);
  assert.match(page, /powerCompanies/);
  assert.match(page, /schoolDistricts/);
  assert.match(page, /faqPage/);
  assert.match(page, /href="\/members"/);
  assert.match(page, /srcset="\/images\/my-bastropia-showcase\.webp"/);
  assert.match(page, /src="\/images\/my-bastropia-showcase\.png"/);
  assert.doesNotMatch(page, /prefers-color-scheme/);
  assert.doesNotMatch(page, /Circle D/);
  assert.doesNotMatch(page, /saved article/i);
  assert.doesNotMatch(page, /custom url/i);
  assert.ok(directoryTowns.includes('Dale'));
  assert.equal(powerCompanies.some((company) => company.id === 'Bluebonnet Electric Cooperative' && company.live), true);
  assert.equal(powerCompanies.find((company) => company.id === 'Other')?.href, '');
  assert.deepEqual(schoolDistricts.map((district) => district.id), ['Bastrop ISD', 'Elgin ISD', 'Smithville ISD', 'McDade ISD']);
  assert.equal(pageHubs.some((entry) => entry.path === '/why-my-bastropia'), true);
  assert.match(members, /href="\/why-my-bastropia"/);
  assert.match(footer, /href="\/why-my-bastropia">Why My Bastropia/);
});
