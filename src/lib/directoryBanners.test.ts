import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveDirectoryBanner } from './directoryBanners.ts';

test('builders and food-drink sell the category banner, and a town falls back to advertise', () => {
  const builders = resolveDirectoryBanner('builders', '', '2026-12-23');
  assert.equal(builders?.kind, 'sold');
  assert.equal(builders?.trackId, 'barron-homes');
  assert.equal(builders?.placement, 'directory-category-builders');
  assert.equal(builders?.href, '/barron');
  const food = resolveDirectoryBanner('food-drink', 'Bastrop', '2026-12-23');
  assert.equal(food?.kind, 'sold');
  assert.equal(food?.name, 'Mr. Brew Coffee');
  assert.equal(food?.placement, 'directory-category-food-drink');
  const health = resolveDirectoryBanner('health', '', '2026-12-23');
  assert.equal(health?.kind, 'open');
  assert.equal(health?.line, 'Your business here: top banner on Health, $40/mo');
  assert.equal(health?.href, '/advertise?placement=directory-category#directory');
  const town = resolveDirectoryBanner('', 'Elgin', '2026-12-23');
  assert.equal(town?.kind, 'open');
  assert.equal(town?.placement, 'directory-town-elgin');
  assert.equal(town?.line, 'Your business here: top banner on Elgin, $40/mo');
  assert.equal(town?.href, '/advertise?placement=directory-town#directory');
  assert.equal(resolveDirectoryBanner('', '', '2026-12-23'), null);
});

test('blank contract dates keep a sold category banner on', () => {
  const openEnded = resolveDirectoryBanner('builders', '', '2099-01-01');
  assert.equal(openEnded?.kind, 'sold');
});
