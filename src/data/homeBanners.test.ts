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
  'mr-brew-coffee',
  'bastrop-mobile',
];

test('square phone banners stay on the advertisers that ship one', () => {
  const squares = homeBanners.filter((banner) => banner.mobileSrc);
  assert.deepEqual(
    squares.map((banner) => banner.id),
    ['rosanky-baptist-church', 'mr-brew-coffee', 'bastrop-mobile'],
  );
  assert.equal(squares[0]?.mobileSrc, '/images/banners/rosanky-baptist-church-square.jpg');
  assert.equal(squares[0]?.src, '/images/banners/rosanky-baptist-church.jpg');
  assert.equal(squares[1]?.mobileSrc, '/images/banners/mr-brew-coffee-square.jpg');
  assert.equal(squares[1]?.src, '/images/banners/mr-brew-coffee.jpg');
  assert.equal(squares[2]?.mobileSrc, '/images/banners/bastrop-mobile-square.jpg');
  assert.equal(squares[2]?.src, '/images/banners/bastrop-mobile.jpg');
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
    'https://mrbrewcoffee.com/bastrop',
    'https://bastropmobile.com/',
  ]);
  assert.deepEqual(homeBanners.map((banner) => banner.alt), [
    'Barron Homes. Your land. Your design. Your home. Custom homes in Bastrop County. Call or text (512) 750-7625.',
    'Barefoot Flower Farms. Fresh blooms, straight from our fields. Grown in Bastrop County.',
    'String Prairie Heating & Air. Cool air. Warm homes. Family-owned AC and heating for Bastrop County. Call (512) 924-9744.',
    'RosaTex Landscaping. Keep your property looking its best. Lawn mowing, tree trimming, junk removal, and mushroom compost. Call or text (512) 798-2569.',
    'Rosanky Baptist Church. A place for faith, family, and community in Bastrop County. Bible study 9:00 AM, worship 10:00 AM every Sunday. 2160 FM 535, Rosanky. Call (512) 360-3968.',
    'Highline. Now serving Bastrop County. Rural internet. City-speed fiber. Fast, reliable fiber for rural homes. Check availability at highlinefast.com.',
    'Limited-time offer. Get featured free for 3 months. Claim your Bastropia listing and join the newsletter. Normally $19.95/mo — $0 for 90 days. No charge unless you choose to continue.',
    'Mr. Brew Coffee. Drive-thru coffee, matcha, and breakfast tacos at 49 Loop 150 W in Bastrop. Open daily 6 AM to 7 PM. Call (512) 412-6081.',
    'Bastrop Mobile. 24/7 mobile repair for cars, trucks, farm equipment, and roadside service in Bastrop. Call (737) 233-9641.',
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
