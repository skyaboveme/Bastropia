import assert from 'node:assert/strict';
import test from 'node:test';
import { homesSponsorMode } from './homesSponsor.ts';

const rotating = [
  { id: 'barron-homes', name: 'Barron Homes', href: 'https://barronhomesinc.com/', src: '/images/banners/barron-homes.jpg', alt: 'Barron Homes' },
];

test('a null exclusive sponsor keeps the homes banner rotation', () => {
  const result = homesSponsorMode(null, rotating);
  assert.equal(result.mode, 'rotation');
  assert.equal(result.slides[0].id, 'barron-homes');
});

test('an exclusive real estate sponsor replaces the homes rotation', () => {
  const result = homesSponsorMode(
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
});
