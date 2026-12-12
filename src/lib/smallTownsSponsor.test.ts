import assert from 'node:assert/strict';
import test from 'node:test';
import { seriesSponsorMode } from './smallTownsSponsor.ts';

const rotating = [
  { id: 'barron-homes', name: 'Barron Homes', href: 'https://barronhomesinc.com/', src: '/images/banners/barron-homes.jpg', alt: 'Barron Homes' },
];

test('a null exclusive sponsor keeps the active banner rotation', () => {
  const result = seriesSponsorMode(null, rotating);
  assert.equal(result.mode, 'rotation');
  assert.equal(result.slides[0].id, 'barron-homes');
});

test('an exclusive sponsor replaces rotation on every Small Towns guide', () => {
  const result = seriesSponsorMode(
    {
      name: 'Example Realty',
      headline: 'Homes along Texas 71',
      cta: 'See listings',
      href: 'https://example.com/listings',
      src: '/images/banners/example-realty.jpg',
      alt: 'Example Realty, sponsored',
    },
    rotating,
  );
  assert.equal(result.mode, 'exclusive');
  assert.equal(result.slides.length, 1);
  assert.equal(result.slides[0].name, 'Example Realty');
  assert.equal(result.slides[0].href, 'https://example.com/listings');
});

test('an empty rotation falls back to the house invitation', () => {
  assert.equal(seriesSponsorMode(null, []).mode, 'house');
});
