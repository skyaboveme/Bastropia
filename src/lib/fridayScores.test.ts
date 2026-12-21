import assert from 'node:assert/strict';
import test from 'node:test';
import { footballSchools, homepageScoreCards, parseTeamBoard, scoreboardHasLive, sportBoardHref } from './fridayScores.ts';
import type { GameResult, UpcomingGame } from './fridayScores.ts';

const school = footballSchools[0];

function page(game: Record<string, unknown>) {
  const payload = {
    props: {
      pageProps: {
        schoolId: 'school-1',
        teamContext: { data: { schoolColor1: '8F0018' } },
        wallCards: { schedule: { data: [game] } },
      },
    },
  };
  return `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(payload)}</script>`;
}

const teams = [
  { teamId: 'school-1', schoolName: 'Bastrop High School', score: 12, result: null },
  { teamId: 'other', schoolName: 'Elgin High School', score: 10, result: null },
];

test('a live MaxPreps contest is live, and a final is not turned into a live score', () => {
  const live = parseTeamBoard(
    page({
      hasResult: false,
      contestIsLive: true,
      timestamp: '2026-12-05T19:00:00',
      homeAwayType: 1,
      teams,
    }),
    school,
  );
  assert.equal(live?.live?.opponent, 'Elgin');
  assert.equal(live?.live?.schoolScore, 12);
  assert.equal(live?.live?.opponentScore, 10);
  assert.equal(live?.last, null);
  assert.equal(scoreboardHasLive([[live!]]), true);

  const final = parseTeamBoard(
    page({
      hasResult: true,
      contestIsLive: false,
      timestamp: '2026-11-21T09:47:00',
      homeAwayType: 0,
      teams: [
        { teamId: 'school-1', schoolName: 'Bastrop High School', score: 37, result: 'L' },
        { teamId: 'other', schoolName: 'Huntsville High School', score: 51, result: 'W' },
      ],
    }),
    school,
  );
  assert.equal(final?.live, null);
  assert.equal(final?.last?.schoolScore, 37);
  assert.equal(final?.last?.opponentScore, 51);
  assert.equal(final?.last?.result, 'lost');
});

test('a live game with no posted number does not invent a score', () => {
  const live = parseTeamBoard(
    page({
      hasResult: false,
      contestIsLive: true,
      timestamp: '2026-12-05T19:00:00',
      homeAwayType: 1,
      teams: [
        { teamId: 'school-1', schoolName: 'Bastrop High School', score: null, result: null },
        { teamId: 'other', schoolName: 'Elgin High School', score: null, result: null },
      ],
    }),
    school,
  );
  assert.equal(live?.live?.schoolScore, null);
  assert.equal(live?.live?.opponentScore, null);
});

function card(school: string, next: UpcomingGame | null, last: GameResult | null = null) {
  const id = footballSchools.find((item) => item.school === school)?.id || school.toLowerCase().replace(/\s+/g, '-');
  return { id, school, live: null, last, next };
}

function upcoming(opponent: string, at: string, when: string, kickoff = '7 pm'): UpcomingGame {
  return { opponent, when, kickoff, side: 'Home', at };
}

test('an empty score list shows the next three scheduled games', () => {
  const football = [card('Bastrop', null), card('Elgin', null)];
  const basketball = [
    card('Cedar Creek', upcoming('Elgin', '2026-12-12T19:30:00', 'December 12, 2026', '7:30 pm')),
    card('Smithville', upcoming('Bastrop', '2026-12-15T18:00:00', 'December 15, 2026', '6 pm')),
    card('McDade', upcoming('Elgin', '2026-12-16T19:00:00', 'December 16, 2026')),
  ];
  const cards = homepageScoreCards(football, [football, basketball]);
  assert.deepEqual(cards, [
    { id: 'cedar-creek', school: 'Cedar Creek', line: 'vs Elgin · December 12, 2026, 7:30 pm' },
    { id: 'smithville', school: 'Smithville', line: 'vs Bastrop · December 15, 2026, 6 pm' },
    { id: 'mcdade', school: 'McDade', line: 'vs Elgin · December 16, 2026, 7 pm' },
  ]);
});

test('listed scores stay on the card when a schedule also has upcoming games', () => {
  const last: GameResult = {
    opponent: 'Huntsville',
    schoolScore: 21,
    opponentScore: 14,
    result: 'won',
    when: 'November 21, 2026',
    kickoff: '',
    place: '',
    side: 'Home',
  };
  const football = [card('Bastrop', upcoming('Elgin', '2026-12-12T19:00:00', 'December 12, 2026'), last)];
  const cards = homepageScoreCards(football, [football]);
  assert.deepEqual(cards, [{ id: 'bastrop', school: 'Bastrop', line: 'W 21–14 Huntsville' }]);
});

test('the empty message stays available when nothing is scheduled', () => {
  assert.deepEqual(homepageScoreCards([card('Bastrop', null)], [[card('Bastrop', null)]]), []);
});

test('a MaxPreps flight payload still yields the next game', () => {
  const schedule = {
    schedule: {
      title: 'Schedule at a Glance',
      data: [
        {
          hasResult: false,
          timestamp: '2026-12-12T19:00:00',
          homeAwayType: 0,
          teams: [
            { teamId: 'school-1', schoolName: 'Bastrop', score: null, result: null, schoolColor: '8F0018' },
            { teamId: 'other', schoolName: 'Elgin', score: null, result: null },
          ],
        },
      ],
    },
  };
  const packed = JSON.stringify(JSON.stringify(schedule)).slice(1, -1);
  const html = `<meta name="branch:deeplink:maxpreps_school_id" content="school-1"/><script>self.__next_f.push([1,"${packed}"])</script>`;
  const board = parseTeamBoard(html, school);
  assert.equal(board?.next?.opponent, 'Elgin');
  assert.equal(board?.next?.side, 'Away');
  assert.equal(board?.next?.when, 'December 12, 2026');
});

test('basketball uses the same school path with the sport swapped', () => {
  assert.equal(
    sportBoardHref('https://www.maxpreps.com/tx/mcdade/mcdade-bulldogs/football/', 'basketball'),
    'https://www.maxpreps.com/tx/mcdade/mcdade-bulldogs/basketball/',
  );
  assert.equal(footballSchools.some((item) => item.id === 'mcdade' && item.mascot === 'Bulldogs'), true);
});
