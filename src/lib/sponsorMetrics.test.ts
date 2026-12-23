import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clickThroughRate,
  dailyTrend,
  impressionKey,
  impressionReady,
  isSponsorBot,
  kvPlacementFor,
  parseSponsorEvent,
  reportWindows,
  sponsorPathOk,
  sponsorPayload,
  sumSponsorDays,
  type SponsorDay,
} from './sponsorMetrics.ts';

test('a view counts only after the slide is on screen, the page is visible, and a second has passed', () => {
  assert.equal(impressionReady({ inView: true, pageVisible: true, shownMs: 1000 }), true);
  assert.equal(impressionReady({ inView: true, pageVisible: true, shownMs: 999 }), false);
  assert.equal(impressionReady({ inView: false, pageVisible: true, shownMs: 1500 }), false);
  assert.equal(impressionReady({ inView: true, pageVisible: false, shownMs: 1500 }), false);
});

test('events keep a stable sponsor, placement, and page, and reject junk', () => {
  const parsed = parseSponsorEvent({
    id: 'barron-homes',
    name: 'Barron Homes',
    placement: 'home-banner',
    path: '/news',
    kind: 'impressions',
  });
  assert.deepEqual(parsed, {
    id: 'barron-homes',
    name: 'Barron Homes',
    placement: 'home-banner',
    path: '/news',
    kind: 'impression',
  });
  assert.equal(parseSponsorEvent({ id: '../x', placement: 'home-banner', path: '/', kind: 'click' }), null);
  assert.equal(parseSponsorEvent({ id: 'barron-homes', placement: 'directory-featured', path: '/', kind: 'click' }), null);
  assert.equal(parseSponsorEvent({ id: 'barron-homes', name: 'Barron Homes', placement: 'directory-category-builders', path: '/directory', kind: 'click' })?.placement, 'directory-category-builders');
  assert.equal(parseSponsorEvent({ id: 'mr-brew-coffee', name: 'Mr. Brew Coffee', placement: 'directory-town-bastrop', path: '/directory', kind: 'impressions' })?.placement, 'directory-town-bastrop');
  assert.equal(sponsorPathOk('/events/page/2'), true);
  assert.equal(sponsorPathOk('https://bastropia.com/'), false);
  assert.equal(impressionKey('barron-homes', 'home-banner', '/'), 'barron-homes|home-banner|/');
  assert.equal(parseSponsorEvent({ id: 'barron-homes', placement: 'directory-wide', path: '/directory', kind: 'click' })?.placement, 'directory-wide');
  assert.equal(parseSponsorEvent({ id: 'barron-homes', placement: 'directory-square', path: '/directory', kind: 'impressions' })?.placement, 'directory-square');
  assert.equal(kvPlacementFor('sky-sponsor'), 'home-banner');
  assert.equal(kvPlacementFor('directory-wide'), 'home-banner');
  assert.equal(kvPlacementFor('front-banner'), 'front-banner');
});

test('obvious bots are skipped and click-through uses views as the base', () => {
  assert.equal(isSponsorBot('Mozilla/5.0 (compatible; Googlebot/2.1)'), true);
  assert.equal(isSponsorBot(''), true);
  assert.equal(isSponsorBot('Mozilla/5.0', true), true);
  assert.equal(isSponsorBot('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), false);
  assert.equal(clickThroughRate(2, 50), '4%');
  assert.equal(clickThroughRate(1, 3), '33.3%');
  assert.equal(clickThroughRate(0, 0), '—');
});

test('report windows and the daily trend add views and clicks', () => {
  const windows = reportWindows('2026-12-23');
  assert.equal(windows.last7, '2026-12-17');
  assert.equal(windows.last30, '2026-11-24');
  assert.equal(windows.monthStart, '2026-12-01');
  const rows: SponsorDay[] = [
    { sponsor_id: 'barron-homes', sponsor_name: 'Barron Homes', placement: 'home-banner', page_path: '/', day: '2026-12-23', impressions: 10, clicks: 1 },
    { sponsor_id: 'barron-homes', sponsor_name: 'Barron Homes', placement: 'front-banner', page_path: '/', day: '2026-12-20', impressions: 4, clicks: 1 },
    { sponsor_id: 'barron-homes', sponsor_name: 'Barron Homes', placement: 'home-banner', page_path: '/news', day: '2026-11-01', impressions: 8, clicks: 0 },
  ];
  assert.deepEqual(sumSponsorDays(rows, windows.last7, windows.today), { impressions: 14, clicks: 2, ctr: '14.3%' });
  assert.deepEqual(sumSponsorDays(rows, windows.monthStart, windows.today), { impressions: 14, clicks: 2, ctr: '14.3%' });
  assert.deepEqual(sumSponsorDays(rows), { impressions: 22, clicks: 2, ctr: '9.1%' });
  const trend = dailyTrend(rows, '2026-12-23', 7);
  assert.equal(trend.length, 7);
  assert.equal(trend[6]?.day, '2026-12-23');
  assert.equal(trend[6]?.impressions, 10);
  assert.equal(trend[3]?.impressions, 4);
  const payload = sponsorPayload({
    id: 'barron-homes',
    name: 'Barron Homes',
    placement: 'home-banner',
    path: '/',
    kind: 'click',
  });
  assert.equal(payload.kind, 'clicks');
});
