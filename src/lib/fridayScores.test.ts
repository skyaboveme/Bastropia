import assert from 'node:assert/strict';
import test from 'node:test';
import { footballSchools, parseTeamBoard, scoreboardHasLive, sportBoardHref } from './fridayScores.ts';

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

test('basketball uses the same school path with the sport swapped', () => {
  assert.equal(
    sportBoardHref('https://www.maxpreps.com/tx/mcdade/mcdade-bulldogs/football/', 'basketball'),
    'https://www.maxpreps.com/tx/mcdade/mcdade-bulldogs/basketball/',
  );
  assert.equal(footballSchools.some((item) => item.id === 'mcdade' && item.mascot === 'Bulldogs'), true);
});
