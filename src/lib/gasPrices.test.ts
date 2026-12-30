import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { resolve } from 'node:path';
import { pickLatestGasName, readLatestGas } from './gasFile.mjs';
import { parseGasSnapshot, type GasSnapshot } from './gasPrices.ts';

const dir = resolve('src/data/gas-prices');

function clauses(snapshot: GasSnapshot) {
  return snapshot.groups.flatMap((group) => group.stations.map((station) => station.clause));
}

function fileClauses(markdown: string) {
  const found: string[] = [];
  for (const chunk of markdown.split(/^## /m).slice(1)) {
    const [heading, ...rest] = chunk.split('\n');
    if (/^Metric|^Context|^Page notes/.test(heading)) continue;
    for (const line of rest) {
      if (line.startsWith('- ')) found.push(line.slice(2).split(' — ')[0].trim());
    }
  }
  return found;
}

function station(snapshot: GasSnapshot, clause: string) {
  const found = snapshot.groups.flatMap((group) => group.stations).find((item) => item.clause === clause);
  assert.ok(found, clause);
  return found;
}

test('the newest dated file wins and junk names do not', () => {
  assert.equal(
    pickLatestGasName(['README.md', 'notes.md', '2026-11-28.md', '2026-11-29.md', '2026-13-01.md', '2026-11-31.md']),
    '2026-11-29',
  );
  assert.equal(pickLatestGasName(['README.md']), null);
});

test('the Nov. 29 snapshot keeps every station and derives the cash low', () => {
  const markdown = readFileSync(resolve(dir, '2026-11-29.md'), 'utf8');
  const snapshot = parseGasSnapshot(markdown, '2026-11-29');

  assert.equal(snapshot.checkedAt, 'Sunday, Nov. 29, 2026, about 2:15 PM CT');
  assert.deepEqual(
    snapshot.groups.map((group) => group.title),
    ['Bastrop', 'Elgin', 'Smithville', 'Rural / in between'],
  );
  assert.equal(snapshot.groups[0].href, 'https://www.gasbuddy.com/gasprices/texas/bastrop');
  assert.equal(snapshot.groups[1].href, 'https://www.gasbuddy.com/gasprices/texas/elgin');
  assert.equal(snapshot.groups[2].href, 'https://www.gasbuddy.com/gasprices/texas/smithville');
  assert.equal(snapshot.groups[3].href, '');
  assert.deepEqual(clauses(snapshot), fileClauses(markdown));

  const card = snapshot.card;
  assert.ok(card);
  assert.equal(card.value, '$2.87');
  assert.equal(card.label, 'Lowest gas');
  assert.equal(card.detail, 'Exxon, Elgin');
  assert.equal(card.href, '/gas');
  assert.equal(card.detail.includes('Cash'), false);
  assert.match(card.title, /Checked Sunday, Nov\. 29, 2026, about 2:15 PM CT/);
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Chevron, 1109 US-290 E');
  assert.equal(snapshot.lowest?.reported, 'about 7:15 AM CT Nov. 29');

  assert.equal(snapshot.lowestUnmarked?.regularText, '$2.87');
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  assert.equal(snapshot.lowestUnmarked?.name, 'Exxon');
  assert.equal(snapshot.lowestUnmarked?.place, 'Elgin');
  assert.equal(snapshot.lowestUnmarked?.clause, 'Exxon, 300 US-290 E');

  const chestnut = station(snapshot, 'Shell, 902 Chestnut St');
  assert.equal(chestnut.regularText, '$2.99');
  assert.equal(chestnut.cash, false);
  assert.match(chestnut.note, /not labeled cash/);

  const listed = station(snapshot, 'B Fuel, 501 SL-230 W; Texaco, 1501 NE SL-230; Shell, 247 SH-71 E');
  assert.equal(listed.regular, null);
  assert.equal(listed.missingText, 'No current price listed');
  assert.doesNotMatch(listed.missingText, /\$/);

  const other = station(snapshot, 'Other Cedar Creek stations on that page');
  assert.equal(other.regular, null);
  assert.equal(other.missingText, 'No current price');

  const rockne = station(snapshot, 'Rockne, Wyldwood, Camp Swift');
  assert.equal(rockne.regular, null);
  assert.equal(rockne.missingText, 'No GasBuddy listing found');

  const redRock = station(snapshot, 'Exxon, 1777 FM-20, Red Rock');
  assert.equal(redRock.regularText, '$2.99');
  assert.equal(redRock.cash, false);
  assert.equal(redRock.reported, 'Nov. 28');
  assert.match(redRock.otherGrades, /midgrade \$3\.69, premium \$4\.09, diesel \$4\.99/);

  const cedarCash = station(snapshot, 'Shell, 1136 SH-21, Cedar Creek');
  assert.equal(cedarCash.cash, true);
  assert.equal(cedarCash.place, 'Cedar Creek');
  assert.equal(cedarCash.regularText, '$3.09');

  for (const item of snapshot.groups.flatMap((group) => group.stations)) {
    if (item.regular === null) assert.doesNotMatch(item.missingText, /\$/);
    else assert.match(item.regularText ?? '', /^\$\d+\.\d{2}$/);
  }

  assert.deepEqual(
    snapshot.context.map((item) => `${item.label} ${item.price}`),
    ['AAA Austin–San Marcos regular average $3.00', 'AAA Texas regular $3.05'],
  );
  assert.equal(snapshot.context.some((item) => item.price === '$3.033'), false);
});

test('a cash low stays cash, and a lower unmarked price is not labeled cash', () => {
  const cashLow = parseGasSnapshot(
    [
      'Pulled Monday, Dec. 1, 2026, about 8:00 AM CT from GasBuddy public city and station pages.',
      '',
      '## Elgin (https://www.gasbuddy.com/gasprices/texas/elgin)',
      '- Chevron, 1 Main — $2.50 cash — about 8:00 AM CT Dec. 1',
      '- Exxon, 2 Main — $2.70 — about 8:00 AM CT Dec. 1',
    ].join('\n'),
    '2026-12-01',
  );
  assert.equal(cashLow.card?.value, '$2.70');
  assert.equal(cashLow.card?.detail, 'Exxon, Elgin');
  assert.equal(cashLow.lowest?.regularText, '$2.50');
  assert.equal(cashLow.lowest?.cash, true);
  assert.equal(cashLow.lowestUnmarked?.regularText, '$2.70');
  assert.equal(cashLow.lowestUnmarked?.cash, false);

  const unmarkedLow = parseGasSnapshot(
    [
      'Pulled Monday, Dec. 1, 2026, about 8:00 AM CT from GasBuddy public city and station pages.',
      '',
      '## Bastrop (https://www.gasbuddy.com/gasprices/texas/bastrop)',
      '- Shell, 1 Main — $2.40 — about 8:00 AM CT Dec. 1 (station offers a cash discount; this price was not labeled cash)',
      '- Valero, 2 Main — $2.10 cash — about 8:00 AM CT Dec. 1',
    ].join('\n'),
    '2026-12-01',
  );
  assert.equal(unmarkedLow.card?.value, '$2.40');
  assert.equal(unmarkedLow.card?.detail, 'Shell, Bastrop');
  assert.equal(unmarkedLow.lowest?.regularText, '$2.10');
  assert.equal(unmarkedLow.lowest?.cash, true);
  const shell = unmarkedLow.groups[0].stations[0];
  assert.equal(shell.cash, false);
  assert.match(shell.note, /not labeled cash/);

  const unmarkedWins = parseGasSnapshot(
    [
      'Pulled Monday, Dec. 1, 2026, about 8:00 AM CT from GasBuddy.',
      '',
      '## Smithville',
      '- Chevron, 1 Main — $2.90 cash — Nov. 30',
      '- Exxon, 2 Main — $2.80 — Nov. 30',
    ].join('\n'),
    '2026-12-01',
  );
  assert.equal(unmarkedWins.card?.value, '$2.80');
  assert.equal(unmarkedWins.card?.detail, 'Exxon, Smithville');
  assert.equal(unmarkedWins.card?.detail.includes('Cash'), false);
});

test('diesel and a missing price never become the regular low', () => {
  const snapshot = parseGasSnapshot(
    [
      'Pulled Monday, Dec. 1, 2026, about 9:00 AM CT from GasBuddy.',
      '',
      '## Rural / in between',
      '- Exxon, 1 FM-20, Red Rock — regular $3.10, midgrade $3.40, premium $3.70, diesel $4.10 — Dec. 1',
      '- Valero, 2 FM-20, Paige — no current price',
      '- Suggested trap, 3 FM-20 — $1.00 cash — Dec. 1',
    ].join('\n'),
    '2026-12-01',
  );
  assert.equal(snapshot.card?.value, '$3.10');
  assert.equal(snapshot.card?.detail, 'Exxon, Red Rock');
  assert.equal(snapshot.lowest?.regularText, '$1.00');
  assert.equal(snapshot.lowest?.cash, true);
  const exxon = snapshot.groups[0].stations[0];
  assert.equal(exxon.regularText, '$3.10');
  assert.equal(exxon.otherGrades.includes('$4.10'), true);
  assert.equal(snapshot.groups[0].stations[1].regular, null);

  const metricNoise = parseGasSnapshot(
    [
      'Pulled Monday, Dec. 1, 2026, about 9:00 AM CT from GasBuddy.',
      '',
      '## Metric (lowest regular)',
      '- **$1.11 cash** at Nowhere, 1 Main, Elgin, reported Dec. 1.',
      '- Suggested now-card: value `$9.99`, label `Lowest gas`, detail `Nope`.',
      '',
      '## Elgin',
      '- Chevron, 5 Main — $2.66 — Dec. 1',
    ].join('\n'),
    '2026-12-01',
  );
  assert.equal(metricNoise.card?.value, '$2.66');
  assert.equal(metricNoise.card?.detail, 'Chevron, Elgin');
  assert.equal(metricNoise.groups.length, 1);
});

test('the committed snapshot is the file the build reads', () => {
  const date = pickLatestGasName(readdirSync(dir));
  assert.ok(date);
  const latest = readLatestGas(dir);
  assert.equal(latest.date, date);
  const onDisk = readFileSync(resolve(dir, `${date}.md`), 'utf8');
  assert.equal(latest.markdown, onDisk);
});

test('the Nov. 30 snapshot keeps the cash price off the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-11-30.md'), 'utf8');
  const snapshot = parseGasSnapshot(markdown, '2026-11-30');
  assert.equal(snapshot.lowest?.regularText, '$2.79');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.card?.value, '$2.87');
  assert.equal(snapshot.card?.detail, 'Exxon, Elgin');
  assert.equal(snapshot.checkedAt, 'Monday, Nov. 30, 2026, about 3:47–3:50 AM CT');
});

test('the Dec. 2 snapshot keeps the cash price off the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-02.md'), 'utf8');
  const snapshot = parseGasSnapshot(markdown, '2026-12-02');
  assert.equal(snapshot.checkedAt, 'Wednesday, Dec. 2, 2026, about 3:52–3:54 AM CT');
  assert.equal(snapshot.card?.value, '$2.81');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'H-E-B, Elgin');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.lowest?.regularText, '$2.69');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Exxon, 2061 SH-71, Cedar Creek');
  assert.match(snapshot.lowest?.note ?? '', /about 2:45 PM CT Nov\. 30/);
  assert.match(snapshot.lowest?.reported ?? '', /Exxon card only/);
  assert.match(snapshot.lowest?.reported ?? '', /cash\/credit 10 cents more/);
});

test('the Dec. 3 snapshot keeps the unmarked $2.77 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-03.md'), 'utf8');
  const snapshot = parseGasSnapshot(markdown, '2026-12-03');
  assert.equal(snapshot.checkedAt, 'Thursday, Dec. 3, 2026, about 3:43 AM CT');
  assert.equal(snapshot.card?.value, '$2.77');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'Murphy USA, Bastrop');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowest?.regularText, '$2.69');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Exxon, 2061 SH-71, Cedar Creek');
  assert.match(snapshot.lowest?.note ?? '', /about 2:45 PM CT Nov\. 30/);
  assert.match(snapshot.lowest?.note ?? '', /card-only/);
});

test('the Dec. 4 snapshot keeps the cash price off the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-04.md'), 'utf8');
  const snapshot = parseGasSnapshot(markdown, '2026-12-04');
  assert.equal(snapshot.checkedAt, 'Friday, Dec. 4, 2026, about 3:44 AM CT');
  assert.equal(snapshot.card?.value, '$2.76');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, "Buc-ee's, Bastrop");
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, "Buc-ee's, 1700 SH-71");
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  const heb = station(snapshot, 'H-E-B, 104 Hasler Blvd');
  assert.equal(heb.regularText, '$2.77');
  assert.equal(heb.cash, false);
  assert.equal(snapshot.lowest?.regularText, '$2.69');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Exxon, 2061 SH-71, Cedar Creek');
  assert.match(snapshot.lowest?.note ?? '', /about 2:45 PM CT Nov\. 30/);
  assert.match(snapshot.lowest?.note ?? '', /card-only/);
});

test('the Dec. 7 snapshot keeps the unmarked $2.84 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-07.md'), 'utf8');
  const snapshot = parseGasSnapshot(markdown, '2026-12-07');
  assert.equal(snapshot.checkedAt, 'Monday, Dec. 7, 2026, about 3:54–3:56 AM CT');
  assert.equal(snapshot.card?.value, '$2.84');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'Circle K, Cedar Creek');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, 'Circle K, 2854 SH-71, Cedar Creek');
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  const tied = station(snapshot, 'Valero / Refuel, 2850 SH-71, Cedar Creek');
  assert.equal(tied.regularText, '$2.84');
  assert.equal(tied.cash, false);
  assert.equal(snapshot.lowest?.regularText, '$2.69');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Valero, 521 SH-71 W');
  assert.equal(snapshot.lowest?.place, 'Bastrop');
  assert.match(snapshot.lowest?.reported ?? '', /2 Days Ago/);
  assert.match(snapshot.lowest?.note ?? '', /Dec\. 5/);
});

test('the Dec. 8 snapshot keeps the unmarked $2.84 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-08.md'), 'utf8');
  const snapshot = parseGasSnapshot(markdown, '2026-12-08');
  assert.equal(snapshot.checkedAt, 'Tuesday, Dec. 8, 2026, about 3:54 AM CT');
  assert.equal(snapshot.card?.value, '$2.84');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'Circle K, Cedar Creek');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, 'Circle K, 2854 SH-71, Cedar Creek');
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  const tied = station(snapshot, 'Valero / Refuel, 2850 SH-71, Cedar Creek');
  assert.equal(tied.regularText, '$2.84');
  assert.equal(tied.cash, false);
  assert.equal(snapshot.lowest?.regularText, '$2.79');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Exxon, 2061 SH-71, Cedar Creek');
  assert.equal(snapshot.lowest?.place, 'Cedar Creek');
  assert.match(snapshot.lowest?.reported ?? '', /1 Day Ago/);
  assert.match(snapshot.lowest?.note ?? '', /Exxon card only/);
});

test('the Dec. 9 snapshot keeps the unmarked $2.84 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-09.md'), 'utf8');
  const snapshot = parseGasSnapshot(markdown, '2026-12-09');
  assert.equal(snapshot.checkedAt, 'Wednesday, Dec. 9, 2026, about 3:44 AM CT');
  assert.equal(snapshot.card?.value, '$2.84');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'Circle K, Cedar Creek');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, 'Circle K, 2854 SH-71, Cedar Creek');
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  const tied = station(snapshot, 'Valero / Refuel, 2850 SH-71, Cedar Creek');
  assert.equal(tied.regularText, '$2.84');
  assert.equal(tied.cash, false);
  const bastropCash = station(snapshot, 'Valero, 521 SH-71 W');
  assert.equal(bastropCash.regularText, '$2.85');
  assert.equal(bastropCash.cash, true);
  assert.equal(bastropCash.place, 'Bastrop');
  const priced = snapshot.groups.flatMap((group) => group.stations).filter((item) => item.regular !== null);
  assert.equal(priced.some((item) => item.clause.includes('2061 SH-71')), false);
});

test('the Dec. 10 snapshot keeps the unmarked $2.84 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-10.md'), 'utf8');
  const date = '2026-12-10';
  const snapshot = parseGasSnapshot(markdown, date);
  assert.equal(snapshot.checkedAt, 'Thursday, Dec. 10, 2026, about 3:46-3:49 AM CT');
  assert.equal(snapshot.card?.value, '$2.84');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'Circle K, Cedar Creek');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, 'Circle K, 2854 SH-71, Cedar Creek');
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  const tied = station(snapshot, 'Valero / Refuel, 2850 SH-71, Cedar Creek');
  assert.equal(tied.regularText, '$2.84');
  assert.equal(tied.cash, false);
  for (const clause of ['Shell, 513 SH-71 W', 'Valero, 521 SH-71 W', 'Shell, 212 SH-71 E']) {
    const cash = station(snapshot, clause);
    assert.equal(cash.regularText, '$2.85');
    assert.equal(cash.cash, true);
    assert.equal(cash.place, 'Bastrop');
  }
});

test('the Dec. 11 snapshot keeps the unmarked $2.79 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-11.md'), 'utf8');
  const date = '2026-12-11';
  const snapshot = parseGasSnapshot(markdown, date);
  assert.equal(snapshot.checkedAt, 'Friday, Dec. 11, 2026, about 3:50 AM CT');
  assert.equal(snapshot.card?.value, '$2.79');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'QuikTrip, Elgin');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, 'QuikTrip, 1222 W US-290');
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  assert.equal(snapshot.lowest?.regularText, '$2.64');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Exxon, 2061 SH-71, Cedar Creek');
  assert.equal(snapshot.lowest?.place, 'Cedar Creek');
});

test('the Dec. 14 snapshot keeps the unmarked $2.72 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-14.md'), 'utf8');
  const date = '2026-12-14';
  const snapshot = parseGasSnapshot(markdown, date);
  assert.equal(snapshot.checkedAt, 'Monday, Dec. 14, 2026, about 3:50 AM CT');
  assert.equal(snapshot.card?.value, '$2.72');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, "Buc-ee's, Bastrop");
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, "Buc-ee's, 1700 SH-71");
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  const tied = station(snapshot, 'Walmart, 1334 US-290 W');
  assert.equal(tied.regularText, '$2.72');
  assert.equal(tied.cash, false);
  assert.equal(tied.place, 'Elgin');
  assert.equal(snapshot.lowest?.regularText, '$2.64');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Exxon, 2061 SH-71, Cedar Creek');
  assert.equal(snapshot.lowest?.place, 'Cedar Creek');
  const nextCash = station(snapshot, 'Shell, 212 SH-71 E');
  assert.equal(nextCash.regularText, '$2.65');
  assert.equal(nextCash.cash, true);
  const smithville = snapshot.groups.find((group) => group.title === 'Smithville');
  assert.ok(smithville);
  assert.equal(smithville.stations.every((item) => item.regular === null), true);
});

test('the Dec. 15 snapshot keeps the unmarked $2.70 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-15.md'), 'utf8');
  const date = '2026-12-15';
  const snapshot = parseGasSnapshot(markdown, date);
  assert.equal(snapshot.checkedAt, 'Tuesday, Dec. 15, 2026');
  assert.equal(snapshot.card?.value, '$2.70');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, "Buc-ee's, Bastrop");
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, "Buc-ee's, 1700 SH-71");
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  assert.equal(snapshot.lowest?.regularText, '$2.65');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Shell, 902 Chestnut St');
  const otherCash = station(snapshot, 'Shell, 212 SH-71 E');
  assert.equal(otherCash.regularText, '$2.65');
  assert.equal(otherCash.cash, true);
  const smithville = snapshot.groups.find((group) => group.title === 'Smithville');
  assert.ok(smithville);
  assert.equal(smithville.stations.every((item) => item.regular === null), true);
});

test('the Dec. 16 snapshot keeps the unmarked $2.73 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-16.md'), 'utf8');
  const date = '2026-12-16';
  const snapshot = parseGasSnapshot(markdown, date);
  assert.equal(snapshot.checkedAt, 'Wednesday, Dec. 16, 2026');
  assert.equal(snapshot.card?.value, '$2.73');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'Shell, Elgin');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, 'Shell, 18810 E US-290');
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  assert.equal(snapshot.lowestUnmarked?.place, 'Elgin');
  assert.equal(snapshot.lowest?.regularText, '$2.65');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Shell, 212 SH-71 E');
  for (const clause of ['Valero, 521 SH-71 W', 'Shell, 902 Chestnut St']) {
    const cash = station(snapshot, clause);
    assert.equal(cash.regularText, '$2.65');
    assert.equal(cash.cash, true);
  }
});

test('the Dec. 17 snapshot keeps the unmarked $2.73 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-17.md'), 'utf8');
  const date = '2026-12-17';
  const snapshot = parseGasSnapshot(markdown, date);
  assert.equal(snapshot.checkedAt, 'Thursday, Dec. 17, 2026, about 3:48 AM CT');
  assert.equal(snapshot.card?.value, '$2.73');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'Shell, Elgin');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, 'Shell, 18810 E US-290');
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  assert.equal(snapshot.lowestUnmarked?.place, 'Elgin');
  assert.equal(snapshot.lowest?.regularText, '$2.65');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Shell, 902 Chestnut St');
  for (const clause of ['Valero, 521 SH-71 W', 'Shell, 212 SH-71 E']) {
    const cash = station(snapshot, clause);
    assert.equal(cash.regularText, '$2.65');
    assert.equal(cash.cash, true);
  }
});

test('the Dec. 18 snapshot keeps the unmarked $2.73 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-18.md'), 'utf8');
  const date = '2026-12-18';
  const snapshot = parseGasSnapshot(markdown, date);
  assert.equal(snapshot.checkedAt, 'Friday, Dec. 18, 2026, about 3:48 AM CT');
  assert.equal(snapshot.card?.value, '$2.73');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'Shell, Elgin');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, 'Shell, 18810 E US-290');
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  assert.equal(snapshot.lowestUnmarked?.place, 'Elgin');
  assert.equal(snapshot.lowest?.regularText, '$2.65');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Shell, 902 Chestnut St');
  for (const clause of ['Valero, 521 SH-71 W', 'Shell, 212 SH-71 E']) {
    const moved = station(snapshot, clause);
    assert.equal(moved.regularText, '$2.79');
    assert.equal(moved.cash, true);
  }
});

test('the Dec. 21 snapshot keeps the unmarked $2.72 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-21.md'), 'utf8');
  const date = '2026-12-21';
  const snapshot = parseGasSnapshot(markdown, date);
  assert.equal(snapshot.checkedAt, 'Monday, Dec. 21, 2026, about 3:50 AM CT');
  assert.equal(snapshot.card?.value, '$2.72');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, "Buc-ee's, Bastrop");
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, "Buc-ee's, 1700 SH-71");
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  assert.equal(snapshot.lowestUnmarked?.place, 'Bastrop');
  const tied = station(snapshot, 'QuikTrip, 305 Jackson St');
  assert.equal(tied.regularText, '$2.72');
  assert.equal(tied.cash, false);
  assert.equal(tied.place, 'Bastrop');
  assert.equal(snapshot.lowest?.regularText, '$2.72');
  assert.equal(snapshot.lowest?.cash, false);
  for (const clause of ['Valero, 521 SH-71 W', 'Shell, 212 SH-71 E', 'Shell, 902 Chestnut St']) {
    const cash = station(snapshot, clause);
    assert.equal(cash.regularText, '$2.79');
    assert.equal(cash.cash, true);
    assert.equal(cash.place, 'Bastrop');
  }
  const cedarCash = station(snapshot, 'Exxon, 2061 SH-71, Cedar Creek');
  assert.equal(cedarCash.regularText, '$2.79');
  assert.equal(cedarCash.cash, true);
  assert.equal(cedarCash.place, 'Cedar Creek');
  const smithville = snapshot.groups.find((group) => group.title === 'Smithville');
  assert.ok(smithville);
  assert.equal(station(snapshot, 'B Fuel, 501 SL-230 W').regularText, '$2.97');
  assert.equal(station(snapshot, 'Chevron & Valero, 1101 W SH-71').regularText, '$2.99');
});

test('the Dec. 22 snapshot keeps the unmarked $2.72 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-22.md'), 'utf8');
  const date = '2026-12-22';
  const snapshot = parseGasSnapshot(markdown, date);
  assert.equal(snapshot.checkedAt, 'Tuesday, Dec. 22, 2026, about 3:46 AM CT');
  assert.equal(snapshot.card?.value, '$2.72');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'Murphy USA, Bastrop');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, 'Murphy USA, 490 Agnes St');
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  assert.equal(snapshot.lowestUnmarked?.place, 'Bastrop');
  for (const clause of ['QuikTrip, 305 Jackson St', "Buc-ee's, 1700 SH-71", 'H-E-B, 104 Hasler Blvd']) {
    const tied = station(snapshot, clause);
    assert.equal(tied.regularText, '$2.72');
    assert.equal(tied.cash, false);
    assert.equal(tied.place, 'Bastrop');
  }
  assert.equal(snapshot.lowest?.regularText, '$2.64');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Exxon, 2061 SH-71, Cedar Creek');
  assert.equal(snapshot.lowest?.place, 'Cedar Creek');
  const chestnut = station(snapshot, 'Shell, 902 Chestnut St');
  assert.equal(chestnut.regularText, '$2.84');
  assert.equal(chestnut.cash, true);
  const smithville = snapshot.groups.find((group) => group.title === 'Smithville');
  assert.ok(smithville);
  assert.equal(station(snapshot, 'Shell, 247 SH-71 E').regularText, '$2.99');
  assert.equal(station(snapshot, 'B Fuel, 501 SL-230 W').regular, null);
});

test('the Dec. 23 snapshot keeps the unmarked $2.76 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-23.md'), 'utf8');
  const date = '2026-12-23';
  const snapshot = parseGasSnapshot(markdown, date);
  assert.equal(snapshot.checkedAt, 'Wednesday, Dec. 23, 2026, about 3:45 AM CT');
  assert.equal(snapshot.card?.value, '$2.76');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'Walmart, Elgin');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.card?.value.includes('2.65'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, 'Walmart, 1334 US-290 W');
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  assert.equal(snapshot.lowestUnmarked?.place, 'Elgin');
  assert.equal(snapshot.lowest?.regularText, '$2.65');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Shell, 212 SH-71 E');
  assert.equal(snapshot.lowest?.place, 'Bastrop');
  const chestnut = station(snapshot, 'Shell, 902 Chestnut St');
  assert.equal(chestnut.regularText, '$2.84');
  assert.equal(chestnut.cash, true);
  const smithville = snapshot.groups.find((group) => group.title === 'Smithville');
  assert.ok(smithville);
  assert.equal(station(snapshot, 'Shell, 247 SH-71 E').regularText, '$2.99');
  assert.equal(station(snapshot, 'B Fuel, 501 SL-230 W').regular, null);
});

test('the Dec. 24 snapshot keeps the unmarked $2.76 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-24.md'), 'utf8');
  const date = '2026-12-24';
  const snapshot = parseGasSnapshot(markdown, date);
  assert.equal(snapshot.checkedAt, 'Thursday, Dec. 24, 2026, about 3:55 AM CT');
  assert.equal(snapshot.card?.value, '$2.76');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'Walmart, Elgin');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.card?.value.includes('2.65'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, 'Walmart, 1334 US-290 W');
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  assert.equal(snapshot.lowestUnmarked?.place, 'Elgin');
  assert.equal(snapshot.lowest?.regularText, '$2.65');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Shell, 212 SH-71 E');
  assert.equal(snapshot.lowest?.place, 'Bastrop');
  const chestnut = station(snapshot, 'Shell, 902 Chestnut St');
  assert.equal(chestnut.regularText, '$3.09');
  assert.equal(chestnut.cash, true);
  const murphy = station(snapshot, 'Murphy USA, 490 Agnes St');
  assert.equal(murphy.regularText, '$2.96');
  assert.equal(murphy.cash, false);
  assert.match(murphy.note, /owner-reported/);
  const smithville = snapshot.groups.find((group) => group.title === 'Smithville');
  assert.ok(smithville);
  assert.equal(station(snapshot, 'Shell, 247 SH-71 E').regularText, '$2.99');
  assert.equal(station(snapshot, 'B Fuel, 501 SL-230 W').regular, null);
});

test('the Dec. 25 snapshot keeps the unmarked $2.79 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-25.md'), 'utf8');
  const date = '2026-12-25';
  const snapshot = parseGasSnapshot(markdown, date);
  assert.equal(snapshot.checkedAt, 'Friday, Dec. 25, 2026, about 3:46 AM CT');
  assert.equal(snapshot.card?.value, '$2.79');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'Chevron, Elgin');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.card?.value.includes('2.65'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, 'Chevron, 18619 US-290 E');
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  assert.equal(snapshot.lowestUnmarked?.place, 'Elgin');
  assert.equal(snapshot.lowest?.regularText, '$2.65');
  assert.equal(snapshot.lowest?.cash, true);
  assert.equal(snapshot.lowest?.clause, 'Shell, 212 SH-71 E');
  assert.equal(snapshot.lowest?.place, 'Bastrop');
  const chestnut = station(snapshot, 'Shell, 902 Chestnut St');
  assert.equal(chestnut.regularText, '$3.09');
  assert.equal(chestnut.cash, true);
  const smithville = snapshot.groups.find((group) => group.title === 'Smithville');
  assert.ok(smithville);
  assert.equal(station(snapshot, 'Shell, 247 SH-71 E').regularText, '$2.99');
  assert.equal(station(snapshot, 'B Fuel, 501 SL-230 W').regular, null);
});

test('the Dec. 28 snapshot keeps the unmarked $2.69 on the card', () => {
  const markdown = readFileSync(resolve(dir, '2026-12-28.md'), 'utf8');
  const date = '2026-12-28';
  const snapshot = parseGasSnapshot(markdown, date);
  assert.equal(snapshot.checkedAt, 'Monday, Dec. 28, 2026, about 3:56 AM CT');
  assert.equal(snapshot.card?.value, '$2.69');
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.detail, 'Exxon, Elgin');
  assert.equal(snapshot.card?.href, '/gas');
  assert.equal(snapshot.card?.detail.includes('Cash'), false);
  assert.equal(snapshot.lowestUnmarked?.clause, 'Exxon, 300 US-290 E, Elgin, TX');
  assert.equal(snapshot.lowestUnmarked?.cash, false);
  assert.equal(snapshot.lowestUnmarked?.place, 'Elgin');
  assert.equal(snapshot.lowest?.regularText, '$2.65');
  assert.equal(snapshot.lowest?.cash, true);
  assert.ok(
    snapshot.lowest?.clause === 'Shell, 902 Chestnut St, Bastrop, TX' ||
      snapshot.lowest?.clause === 'Shell, 212 SH-71 E, Bastrop, TX',
  );
  assert.equal(snapshot.lowest?.place, 'Bastrop');
  const otherCash = station(
    snapshot,
    snapshot.lowest?.clause === 'Shell, 902 Chestnut St, Bastrop, TX'
      ? 'Shell, 212 SH-71 E, Bastrop, TX'
      : 'Shell, 902 Chestnut St, Bastrop, TX',
  );
  assert.equal(otherCash.regularText, '$2.65');
  assert.equal(otherCash.cash, true);
  const bastropUnmarked = snapshot.groups
    .find((group) => group.title === 'Bastrop')
    ?.stations.filter((item) => item.regular != null && !item.cash)
    .sort((left, right) => (left.regular ?? 0) - (right.regular ?? 0))[0];
  assert.equal(bastropUnmarked?.regularText, '$2.75');
  assert.equal(bastropUnmarked?.clause, 'Valero, 521 SH-71 W, Bastrop, TX');
  const cedarUnmarked = snapshot.groups
    .find((group) => group.title === 'Cedar Creek')
    ?.stations.filter((item) => item.regular != null && !item.cash)
    .sort((left, right) => (left.regular ?? 0) - (right.regular ?? 0))[0];
  assert.equal(cedarUnmarked?.regularText, '$2.84');
  assert.equal(cedarUnmarked?.clause, 'Circle K, 2854 SH-71, Cedar Creek, TX');
  const cedarCash = station(snapshot, 'Exxon, 2061 SH-71, Cedar Creek, TX');
  assert.equal(cedarCash.regularText, '$2.69');
  assert.equal(cedarCash.cash, true);
  const smithville = snapshot.groups.find((group) => group.title === 'Smithville');
  assert.ok(smithville);
  assert.equal(smithville.stations.every((item) => item.regular === null), true);
  assert.equal(station(snapshot, 'Shell, 247 SH-71 E, Smithville, TX').regular, null);
  assert.equal(station(snapshot, 'B Fuel, 501 SL-230 W, Smithville, TX').regular, null);
});

test('the newest gas snapshot is the max dated file and keeps cash off the card when an unmarked price exists', () => {
  const newest = pickLatestGasName(readdirSync(dir));
  assert.ok(newest);
  const { date, markdown } = readLatestGas(dir);
  assert.equal(date, newest);
  const snapshot = parseGasSnapshot(markdown, date);
  assert.equal(snapshot.date, date);
  assert.ok(snapshot.card);
  assert.equal(snapshot.card?.label, 'Lowest gas');
  assert.equal(snapshot.card?.href, '/gas');
  if (snapshot.lowestUnmarked) {
    assert.equal(snapshot.card?.value, snapshot.lowestUnmarked.regularText);
    assert.equal(snapshot.lowestUnmarked.cash, false);
    assert.equal(snapshot.card?.detail.includes('Cash'), false);
  }
});
