import assert from 'node:assert/strict';
import test from 'node:test';
import { footballSchools, type SchoolScore } from './fridayScores.ts';
import { mergeSchedules, type CollegeScore } from './collegeScores.ts';
import { clipStamp, clipTitle, collegeCard, gameVideos, schoolCard, shortWhen } from './scoreboardView.ts';

const bastrop = footballSchools[0];
const elgin = footballSchools[2];

function clip(id: string, stamp: string, title = 'Pflugerville High School vs. Bastrop High School', kind = 'Teaser') {
  return { id, title, href: `https://www.nfhsnetwork.com/highlights/${id}`, image: `https://recaps.nfhsnetwork.com/x/ppv2_${stamp}123.jpg`, kind };
}

test('shortWhen trims the month and year', () => {
  assert.equal(shortWhen('December 18, 2026'), 'Dec 18');
  assert.equal(shortWhen('September 5, 2026'), 'Sept 5');
  assert.equal(shortWhen('Friday'), 'Friday');
});

test('clipTitle splits the playoff note from the matchup', () => {
  assert.deepEqual(clipTitle('2026 UIL Football Playoffs Huntsville High School vs. Bastrop High School — UIL'), {
    matchup: 'Huntsville vs. Bastrop',
    note: '2026 UIL Playoffs',
  });
  assert.deepEqual(clipTitle('Elgin High School vs. Rudder High School - Elgin'), { matchup: 'Elgin vs. Rudder', note: '' });
  assert.equal(clipStamp('https://x/ppv2_20261118170306329217.jpg'), '20261118170306');
  assert.equal(clipStamp('https://x/thumb.jpg'), '');
});

test('gameVideos keeps every real clip once, newest upload first', () => {
  const videos = gameVideos([
    { school: bastrop, color: '#8F0018', highlights: [clip('hlt1', '20261014162423'), clip('hlt2', '20261122191906')] },
    { school: elgin, color: '#754ACC', highlights: [clip('hlt3', '20261111170059'), clip('hlt1', '20261014162423')] },
  ]);
  assert.deepEqual(videos.map((video) => video.id), ['hlt2', 'hlt3', 'hlt1']);
  assert.equal(videos[1].school, 'elgin');
  assert.equal(videos[0].sport, 'football');
  assert.equal(videos[0].href, 'https://www.nfhsnetwork.com/highlights/hlt2');
});

test('schoolCard marks the winner and links the first clip', () => {
  const score = {
    id: 'bastrop',
    href: bastrop.href,
    last: { opponent: 'Huntsville', schoolScore: 37, opponentScore: 51, result: 'lost', when: 'November 21, 2026', kickoff: '', place: '', side: 'Home' },
    next: null,
    live: null,
  } as unknown as SchoolScore;
  const view = schoolCard({ school: bastrop, score, logo: '', color: '#8F0018', highlights: [clip('hlt9', '20261122191906')] }, 'football');
  assert.equal(view.status, 'final');
  assert.equal(view.mark, 'L');
  assert.deepEqual(view.rows.map((row) => [row.name, row.score, row.winner]), [
    ['Bastrop', 37, false],
    ['Huntsville', 51, true],
  ]);
  assert.equal(view.detail, 'Final · Nov 21 · Home');
  assert.equal(view.video?.href, 'https://www.nfhsnetwork.com/highlights/hlt9');
  assert.equal(view.school, 'bastrop');
});

test('schoolCard with no score falls back to an empty card', () => {
  const view = schoolCard({ school: elgin, logo: '', color: '#754ACC', highlights: [] }, 'basketball');
  assert.equal(view.status, 'none');
  assert.equal(view.rows.length, 0);
  assert.equal(view.video, null);
  assert.equal(view.next, '');
});

test('schoolCard shows live scores with a dash when the feed has no number', () => {
  const score = {
    id: 'elgin',
    href: elgin.href,
    last: null,
    next: null,
    live: { opponent: 'Glenn', schoolScore: null, opponentScore: 12, when: '', kickoff: '', side: 'Away' },
  } as unknown as SchoolScore;
  const view = schoolCard({ school: elgin, score, logo: '', color: '#754ACC', highlights: [] }, 'basketball');
  assert.equal(view.status, 'live');
  assert.equal(view.rows[0].score, null);
  assert.equal(view.detail, 'Live · @ Glenn');
});

test('collegeCard keeps the ESPN link and the next game', () => {
  const team: CollegeScore = {
    id: '2636',
    school: 'UTSA',
    mascot: 'Roadrunners',
    href: 'https://www.espn.com/college-football/team/_/id/2636',
    logo: '',
    color: '#0c2340',
    record: '11-2',
    standing: '',
    live: false,
    last: { opponent: 'North Texas', schoolScore: 39, opponentScore: 38, result: 'won', when: 'December 5, 2026', kickoff: '7 pm', side: 'Home', detail: 'Final/OT' },
    next: { opponent: 'Air Force', when: 'December 23, 2026', kickoff: '4:30 pm', side: 'Away' },
  };
  const view = collegeCard(team);
  assert.equal(view.school, 'college');
  assert.equal(view.mark, 'W');
  assert.equal(view.detail, 'Final/OT · Dec 5 · Home');
  assert.equal(view.next, '@ Air Force · Dec 23, 4:30 pm');
  assert.deepEqual(view.links, [{ label: 'ESPN', href: team.href }]);
});

test('mergeSchedules folds regular season finals in front of bowl games', () => {
  const merged = mergeSchedules(
    { team: { recordSummary: '10-3' }, events: [{ date: '2026-12-19T20:30Z' }] },
    { events: [{ date: '2026-11-28T00:30Z' }, { date: '2026-12-05T21:00Z' }, { date: '2026-12-19T20:30Z' }] },
  );
  assert.deepEqual(merged.events?.map((event) => event.date), ['2026-11-28T00:30Z', '2026-12-05T21:00Z', '2026-12-19T20:30Z']);
  assert.equal(merged.team?.recordSummary, '10-3');
  const same = { events: [{ date: 'x' }] };
  assert.equal(mergeSchedules(same, null), same);
});
