import assert from 'node:assert/strict';
import test from 'node:test';
import { homeBanners } from './homeBanners.ts';

test('only Rosanky Baptist Church has a square phone banner', () => {
  const squares = homeBanners.filter((banner) => banner.mobileSrc);
  assert.deepEqual(
    squares.map((banner) => banner.id),
    ['rosanky-baptist-church'],
  );
  assert.equal(squares[0]?.mobileSrc, '/images/banners/rosanky-baptist-church-square.jpg');
  assert.equal(squares[0]?.src, '/images/banners/rosanky-baptist-church.jpg');
  assert.ok(homeBanners.every((banner) => banner.src.startsWith('/images/banners/')));
});
