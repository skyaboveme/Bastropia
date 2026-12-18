import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { resolve } from 'node:path';
import {
  LOTTERY_GAMES,
  biggestJackpot,
  buildLotterySnapshot,
  drawWhen,
  gameInfo,
  isLotterySnapshot,
  loadLotterySnapshot,
  lotteryAnswer,
  lotteryFaqs,
  mergeLotterySnapshots,
  nextScheduledDraw,
  parseLotteryCsv,
  parseLotteryHomepage,
  parseLotteryRss,
  parsePrizeAmount,
  shortPrize,
  type LotteryGameId,
  type LotterySnapshot,
} from './lottery.ts';

const dir = resolve('scripts/fixtures/lottery');
const fixture = (name: string) => readFileSync(resolve(dir, name), 'utf8');
const homepage = fixture('texaslottery-home-2026-12-18.html');
const rss = fixture('tlc_latest-2026-12-18.xml');
const csvFiles: Record<LotteryGameId, string> = {
  powerball: 'powerball-tail.csv',
  'mega-millions': 'megamillions-tail.csv',
  'lotto-texas': 'lottotexas-tail.csv',
  'texas-two-step': 'texastwostep-tail.csv',
  'cash-five': 'cashfive-tail.csv',
};
const csv = Object.fromEntries(Object.entries(csvFiles).map(([id, file]) => [id, fixture(file)])) as Record<LotteryGameId, string>;
const fallback = JSON.parse(readFileSync(resolve('src/data/lottery-fallback.json'), 'utf8')) as LotterySnapshot;
const fetchedAt = '2026-12-18T15:00:00.000Z';

function game(snapshot: LotterySnapshot, id: LotteryGameId) {
  const found = snapshot.games.find((item) => item.id === id);
  assert.ok(found, id);
  return found;
}

test('Powerball CSV rows become sorted draws, newest first, with Power Play', () => {
  const draws = parseLotteryCsv(csv.powerball, gameInfo('powerball'));
  assert.equal(draws.length, 10);
  assert.deepEqual(draws[0], { date: '2026-12-16', numbers: [1, 12, 15, 28, 67], bonus: 16, multiplier: 2 });
  assert.equal(draws[1].date, '2026-12-14');
  assert.ok(draws.every((draw, index) => index === 0 || draw.date < draws[index - 1].date));
});

test('each game reads its own column layout', () => {
  const mega = parseLotteryCsv(csv['mega-millions'], gameInfo('mega-millions'))[0];
  assert.deepEqual(mega, { date: '2026-12-15', numbers: [10, 22, 24, 58, 60], bonus: 6, multiplier: null });
  const lotto = parseLotteryCsv(csv['lotto-texas'], gameInfo('lotto-texas'))[0];
  assert.deepEqual(lotto, { date: '2026-12-16', numbers: [9, 16, 17, 33, 44, 47], bonus: null, multiplier: null });
  const twoStep = parseLotteryCsv(csv['texas-two-step'], gameInfo('texas-two-step'))[0];
  assert.deepEqual(twoStep, { date: '2026-12-17', numbers: [4, 12, 20, 31], bonus: 35, multiplier: null });
  const cashFive = parseLotteryCsv(csv['cash-five'], gameInfo('cash-five'))[0];
  assert.deepEqual(cashFive, { date: '2026-12-17', numbers: [2, 7, 13, 22, 35], bonus: null, multiplier: null });
});

test('bad CSV rows are skipped, not guessed', () => {
  const text = [
    'Powerball,12,16,2026,67,12,15,28,1,16,2',
    'Powerball,13,40,2026,1,2,3,4,5,6,2',
    'Powerball,12,14,2026,2,56,x,1,55,11,2',
    'Mega Millions,12,15,2026,22,60,58,10,24,6,',
    '',
    'garbage',
  ].join('\n');
  const draws = parseLotteryCsv(text, gameInfo('powerball'));
  assert.equal(draws.length, 1);
  assert.equal(draws[0].date, '2026-12-16');
});

test('prize text becomes dollars', () => {
  assert.equal(parsePrizeAmount('$60 Million'), 60_000_000);
  assert.equal(parsePrizeAmount('$26.25 Million'), 26_250_000);
  assert.equal(parsePrizeAmount('$1.35 Million'), 1_350_000);
  assert.equal(parsePrizeAmount('$1.2 Billion'), 1_200_000_000);
  assert.equal(parsePrizeAmount('$25,000'), 25_000);
  assert.equal(parsePrizeAmount('Jackpot pending'), null);
  assert.equal(parsePrizeAmount(null), null);
  assert.equal(shortPrize(70_000_000), '$70M');
  assert.equal(shortPrize(26_250_000), '$26.25M');
  assert.equal(shortPrize(1_200_000_000), '$1.2B');
  assert.equal(shortPrize(25_000), '$25K');
});

test('the saved homepage gives jackpots and next draws from the live grid, not the commented copies', () => {
  const tiles = parseLotteryHomepage(homepage);
  const by = (slug: string) => tiles.find((tile) => tile.slug === slug);
  assert.deepEqual(by('Powerball'), {
    slug: 'Powerball',
    prizeLabel: 'Est. Annuitized Jackpot',
    prizeText: '$60 Million',
    cashValueText: '$25.7 Million',
    nextDraw: '2026-12-19',
    resultsDate: '2026-12-16',
    numbers: [1, 12, 15, 28, 67],
    bonus: 16,
    multiplier: 2,
  });
  assert.equal(by('Mega_Millions')?.prizeText, '$70 Million');
  assert.equal(by('Mega_Millions')?.nextDraw, '2026-12-18');
  assert.equal(by('Mega_Millions')?.bonus, 6);
  assert.equal(by('Lotto_Texas')?.prizeText, '$26.25 Million');
  assert.equal(by('Texas_Two_Step')?.prizeLabel, 'Advertised Jackpot');
  assert.equal(by('Texas_Two_Step')?.prizeText, '$1.35 Million');
  assert.equal(by('Texas_Two_Step')?.nextDraw, '2026-12-21');
  assert.equal(by('Cash_Five')?.prizeLabel, 'Top Prize');
  assert.equal(by('Cash_Five')?.prizeText, '$25,000');
  assert.equal(by('Cash_Five')?.nextDraw, '2026-12-18');
  assert.deepEqual(by('Cash_Five')?.numbers, [2, 7, 13, 22, 35]);
});

test('the RSS feed gives the same latest numbers and jackpots', () => {
  const items = parseLotteryRss(rss);
  const by = (name: string) => items.find((item) => item.name === name);
  assert.deepEqual(by('Powerball')?.latest, { date: '2026-12-16', numbers: [1, 12, 15, 28, 67], bonus: 16, multiplier: 2 });
  assert.equal(by('Powerball')?.prizeText, '$60 Million');
  assert.equal(by('Powerball')?.cashValueText, '$25.7 Million');
  assert.equal(by('Powerball')?.nextDraw, '2026-12-19');
  assert.equal(by('Mega Millions')?.latest?.bonus, 6);
  assert.equal(by('Texas Two Step')?.prizeText, '$1.35 Million');
  assert.equal(by('Texas Two Step')?.prizeLabel, 'Advertised Jackpot');
  assert.deepEqual(by('Cash Five')?.latest?.numbers, [2, 7, 13, 22, 35]);
  assert.equal(by('Cash Five')?.prizeText, null);
});

test('a full snapshot from every source', () => {
  const snapshot = buildLotterySnapshot({ csv, homepage, rss }, fetchedAt);
  assert.ok(isLotterySnapshot(snapshot));
  assert.deepEqual(snapshot.games.map((item) => item.id), LOTTERY_GAMES.map((item) => item.id));
  const pb = game(snapshot, 'powerball');
  assert.equal(pb.prizeAmount, 60_000_000);
  assert.equal(pb.nextDraw, '2026-12-19');
  assert.equal(pb.draws.length, 10);
  const cf = game(snapshot, 'cash-five');
  assert.equal(cf.prizeKind, 'top-prize');
  assert.equal(cf.prizeText, '$25,000');
});

test('when the homepage fails, RSS fills the jackpot; when both fail, the jackpot is left empty', () => {
  const rssOnly = buildLotterySnapshot({ csv, homepage: null, rss }, fetchedAt);
  assert.equal(game(rssOnly, 'mega-millions').prizeText, '$70 Million');
  assert.equal(game(rssOnly, 'mega-millions').nextDraw, '2026-12-18');
  const csvOnly = buildLotterySnapshot({ csv, homepage: null, rss: null }, fetchedAt);
  assert.equal(game(csvOnly, 'mega-millions').prizeText, null);
  assert.equal(game(csvOnly, 'mega-millions').prizeAmount, null);
  // Next draw comes from the official schedule: Tue/Fri after Tue, Dec. 15.
  assert.equal(game(csvOnly, 'mega-millions').nextDraw, '2026-12-18');
});

test('a draw on the homepage that the CSV has not caught up to is added on top', () => {
  const lagging = csv.powerball.split('\n').filter((line) => !line.startsWith('Powerball,12,16,2026')).join('\n');
  const snapshot = buildLotterySnapshot({ csv: { ...csv, powerball: lagging }, homepage, rss: null }, fetchedAt);
  const pb = game(snapshot, 'powerball');
  assert.deepEqual(pb.draws[0], { date: '2026-12-16', numbers: [1, 12, 15, 28, 67], bonus: 16, multiplier: 2 });
  assert.equal(pb.draws[1].date, '2026-12-14');
});

test('the fallback file is a real, complete snapshot', () => {
  assert.ok(isLotterySnapshot(fallback));
  assert.equal(fallback.games.length, 5);
  for (const item of fallback.games) {
    assert.ok(item.draws.length >= 8, item.id);
    assert.ok(item.prizeText, item.id);
    assert.ok(item.nextDraw, item.id);
  }
});

test('a failed fetch falls back to the saved snapshot', async () => {
  const failing = async () => {
    throw new Error('offline');
  };
  const loaded = await loadLotterySnapshot(fallback, failing as typeof fetch, { timeoutMs: 50 });
  assert.deepEqual(loaded, fallback);
  const notFound = async () => new Response('nope', { status: 503 });
  const loaded503 = await loadLotterySnapshot(fallback, notFound as typeof fetch, { timeoutMs: 50 });
  assert.deepEqual(loaded503, fallback);
});

test('a partial fetch keeps the fallback for games that did not answer', async () => {
  const onlyPowerball = async (url: string) =>
    url.endsWith('powerball.csv') ? new Response(csv.powerball) : new Response('', { status: 500 });
  const loaded = await loadLotterySnapshot(fallback, onlyPowerball as typeof fetch, { now: new Date(fetchedAt) });
  assert.equal(loaded.fetchedAt, fetchedAt);
  assert.deepEqual(game(loaded, 'mega-millions').draws, game(fallback, 'mega-millions').draws);
  // The fallback jackpot is still ahead of the newest draw, so it stays.
  assert.equal(game(loaded, 'mega-millions').prizeText, game(fallback, 'mega-millions').prizeText);
});

test('an old jackpot is dropped once its drawing has results', () => {
  const previous = buildLotterySnapshot({ csv, homepage, rss }, fetchedAt);
  const later = buildLotterySnapshot(
    {
      csv: { ...csv, 'mega-millions': `${csv['mega-millions'].trim()}\nMega Millions,12,18,2026,1,2,3,4,5,6,\n` },
      homepage: null,
      rss: null,
    },
    '2026-12-19T15:00:00.000Z',
  );
  const merged = mergeLotterySnapshots(later, previous);
  assert.ok(merged);
  const mm = game(merged, 'mega-millions');
  assert.equal(mm.draws[0].date, '2026-12-18');
  assert.equal(mm.prizeText, null);
  assert.equal(mm.nextDraw, '2026-12-22');
});

test('the biggest upcoming jackpot wins, and Cash Five never does', () => {
  const snapshot = buildLotterySnapshot({ csv, homepage, rss }, fetchedAt);
  assert.equal(biggestJackpot(snapshot, new Date('2026-12-18T15:00:00Z'))?.id, 'mega-millions');
  // After Friday's Mega Millions drawing, its $70M is no longer upcoming.
  assert.equal(biggestJackpot(snapshot, new Date('2026-12-19T15:00:00Z'))?.id, 'powerball');
  const huge = structuredClone(snapshot);
  game(huge, 'cash-five').prizeAmount = 9_000_000_000;
  assert.equal(biggestJackpot(huge, new Date('2026-12-18T15:00:00Z'))?.id, 'mega-millions');
  const none = structuredClone(snapshot);
  for (const item of none.games) item.prizeAmount = null;
  assert.equal(biggestJackpot(none), null);
});

test('draw days and the plain answer come from the data', () => {
  assert.equal(nextScheduledDraw('2026-12-17', [1, 2, 3, 4, 5, 6]), '2026-12-18');
  assert.equal(nextScheduledDraw('2026-12-19', [1, 2, 3, 4, 5, 6]), '2026-12-21');
  const morning = new Date('2026-12-18T15:00:00Z');
  assert.equal(drawWhen('2026-12-18', morning), 'Tonight');
  assert.equal(drawWhen('2026-12-19', morning), 'Tomorrow');
  assert.equal(drawWhen('2026-12-21', morning), 'Mon');
  const snapshot = buildLotterySnapshot({ csv, homepage, rss }, fetchedAt);
  const answer = lotteryAnswer(snapshot, morning);
  assert.match(answer, /^The biggest Texas Lottery jackpot is Mega Millions at an estimated \$70 million for Friday, Dec\. 18/);
  assert.match(answer, /The latest Powerball numbers, drawn Dec\. 16, are 1-12-15-28-67 with Powerball 16 \(Power Play 2x\)/);
  assert.match(answer, /the latest Mega Millions numbers, drawn Dec\. 15, are 10-22-24-58-60 with Mega Ball 6\./);
  assert.doesNotMatch(answer, /Cash Five at/);
  const faqs = lotteryFaqs(snapshot, morning);
  assert.equal(faqs.length, 3);
  assert.match(faqs[0].a, /Cash Five \(Thursday, Dec\. 17\): 2-7-13-22-35/);
  assert.equal(faqs[1].a.match(/Mega Millions/g)?.length, 1);
  assert.match(faqs[1].a, /Cash Five: \$25,000 top prize/);
});
