import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { homeBanners } from './homeBanners.ts';

const ids = [
  'barron-homes',
  'barefoot-flower-farms',
  'string-prairie-heating',
  'rosatex-landscaping',
  'rosanky-baptist-church',
  'highline',
  'featured-3-months',
];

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

test('each site banner keeps its link and alt and ships a desktop and phone video', () => {
  assert.deepEqual(homeBanners.map((banner) => banner.id), ids);
  assert.deepEqual(homeBanners.map((banner) => banner.href), [
    'https://barronhomesinc.com/',
    'https://barefootflowerfarms.com/',
    'https://stringprairieheatingandair.com/',
    'https://rosatexlandscaping.com/',
    'https://www.rosankybc.org/',
    'https://refer.highlinefast.com/stevegibson2',
    '/featured-special',
  ]);
  assert.deepEqual(homeBanners.map((banner) => banner.alt), [
    'Barron Homes. Your land. Your design. Your home. Custom homes in Bastrop County. Call or text (512) 750-7625.',
    'Barefoot Flower Farms. Fresh blooms, straight from our fields. Grown in Bastrop County.',
    'String Prairie Heating & Air. Cool air. Warm homes. Family-owned AC and heating for Bastrop County. Call (512) 924-9744.',
    'RosaTex Landscaping. Keep your property looking its best. Lawn mowing, tree trimming, junk removal, and mushroom compost. Call or text (512) 798-2569.',
    'Rosanky Baptist Church. A place for faith, family, and community in Bastrop County. Bible study 9:00 AM, worship 10:00 AM every Sunday. 2160 FM 535, Rosanky. Call (512) 360-3968.',
    'Highline. Now serving Bastrop County. Rural internet. City-speed fiber. Fast, reliable fiber for rural homes. Check availability at highlinefast.com.',
    'Limited-time offer. Get featured free for 3 months. Claim your Bastropia listing and join the newsletter. Normally $19.95/mo — $0 for 90 days. No charge unless you choose to continue.',
  ]);
  for (const banner of homeBanners) {
    assert.ok(banner.video);
    for (const cut of [banner.video.desktop, banner.video.mobile]) {
      assert.equal(cut.mp4, `/videos/banners/${banner.id}-${cut === banner.video.desktop ? 'desktop' : 'mobile'}.mp4`);
      assert.equal(cut.webm, `/videos/banners/${banner.id}-${cut === banner.video.desktop ? 'desktop' : 'mobile'}.webm`);
      assert.equal(cut.poster, `/videos/banners/${banner.id}-${cut === banner.video.desktop ? 'desktop' : 'mobile'}-poster.jpg`);
      for (const file of [cut.mp4, cut.webm, cut.poster]) {
        assert.equal(existsSync(new URL(`../../public${file}`, import.meta.url)), true, file);
      }
    }
  }
});
