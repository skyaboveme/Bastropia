import assert from 'node:assert/strict';
import test from 'node:test';
import { listingSitemapPaths } from './listingSitemap.ts';

test('indexable listing pages enter the sitemap and noindex rows stay out', () => {
  const paths = listingSitemapPaths([
    {
      href: '/skips-plumbing',
      name: 'Skips Plumbing',
      ownerVerified: true,
      summary: 'Owner verified plumbing.',
    },
    {
      href: '/here-we-go-again',
      name: 'Here We Go Again',
      summary: 'An antique store in Bastrop.',
    },
    {
      href: '/tuck-law-pllc',
      name: 'Tuck Law PLLC',
      ownerVerified: true,
    },
    {
      href: 'https://example.test/offsite',
      name: 'Offsite Chamber Row',
      ownerVerified: true,
    },
    {
      href: '/602',
      name: '602 Brewing Company',
      source: 'partner',
    },
  ]);
  assert.deepEqual(paths, ['/skips-plumbing', '/tuck-law-pllc']);
  assert.equal(paths.includes('/here-we-go-again'), false);
  assert.equal(paths.includes('/602'), false);
});
