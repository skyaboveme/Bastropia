const headers = {
  'user-agent': 'BastropiaBot/1.0 (+https://bastropia.com)',
  accept: 'text/html',
};

export type GameResult = {
  opponent: string;
  schoolScore: number;
  opponentScore: number;
  result: 'won' | 'lost' | 'tied';
  when: string;
  kickoff: string;
  place: string;
  side: 'Home' | 'Away' | '';
  /** ISO timestamp of the final, when the feed has one. */
  at?: string;
};

export type UpcomingGame = {
  opponent: string;
  when: string;
  kickoff: string;
  side: 'Home' | 'Away' | '';
  /** ISO timestamp from the schedule, used to order the next games. */
  at: string;
};

export type GameHighlight = {
  id: string;
  title: string;
  href: string;
  image: string;
  kind: string;
};

/** Last final plus the next listed kickoff for one county varsity team. */
export type SchoolScore = {
  id: string;
  school: string;
  mascot: string;
  href: string;
  watch: string;
  logo: string;
  color: string;
  last: GameResult | null;
  next: UpcomingGame | null;
  highlights: GameHighlight[];
  /** Set only when MaxPreps marks the contest live. Scores stay blank when the feed has no number. */
  live: {
    opponent: string;
    schoolScore: number | null;
    opponentScore: number | null;
    when: string;
    kickoff: string;
    side: 'Home' | 'Away' | '';
  } | null;
  /** Flattened last-game fields for older call sites. */
  opponent: string;
  schoolScore: number;
  opponentScore: number;
  result: 'won' | 'lost' | 'tied' | '';
  when: string;
  kickoff: string;
  place: string;
  side: 'Home' | 'Away' | '';
};

export const footballSchools: {
  id: string;
  school: string;
  mascot: string;
  href: string;
  watch: string;
  logo?: string;
  color?: string;
}[] = [
  {
    id: 'bastrop',
    school: 'Bastrop',
    mascot: 'Bears',
    href: 'https://www.maxpreps.com/tx/bastrop/bastrop-bears/football/',
    watch: 'https://www.nfhsnetwork.com/schools/bastrop-high-school-bastrop-tx',
    color: '#8F0018',
  },
  {
    id: 'cedar-creek',
    school: 'Cedar Creek',
    mascot: 'Eagles',
    href: 'https://www.maxpreps.com/tx/cedar-creek/cedar-creek-eagles/football/',
    watch: 'https://www.nfhsnetwork.com/schools/cedar-creek-high-school-bastrop-tx',
    color: '#022C66',
  },
  {
    id: 'elgin',
    school: 'Elgin',
    mascot: 'Wildcats',
    href: 'https://www.maxpreps.com/tx/elgin/elgin-wildcats/football/',
    watch: 'https://www.nfhsnetwork.com/schools/elgin-high-school-elgin-tx',
    color: '#754ACC',
  },
  {
    id: 'smithville',
    school: 'Smithville',
    mascot: 'Tigers',
    href: 'https://www.maxpreps.com/tx/smithville/smithville-tigers/football/',
    watch: 'https://www.nfhsnetwork.com/schools/smithville-high-school-smithville-tx',
    color: '#CC4E10',
  },
  {
    id: 'mcdade',
    school: 'McDade',
    mascot: 'Bulldogs',
    href: 'https://www.maxpreps.com/tx/mcdade/mcdade-bulldogs/football/',
    watch: 'https://www.nfhsnetwork.com/schools/mcdade-high-school-mcdade-tx',
  },
];

const cache: { at: number; value: SchoolScore[] } = { at: 0, value: [] };

const monthNames = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

type GlanceTeam = {
  teamId: string;
  schoolName: string;
  score: number | null;
  result: string | null;
  mascotUrl?: string;
  schoolColor?: string;
};

type GlanceGame = {
  hasResult: boolean;
  contestIsLive?: boolean;
  timestamp: string;
  homeAwayType: number;
  teams: GlanceTeam[];
};

function gameIsLive(game: GlanceGame) {
  return game.contestIsLive === true;
}

function stampParts(iso: string) {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) return { when: '', kickoff: '' };
  const when = `${monthNames[Number(match[2]) - 1]} ${Number(match[3])}, ${match[1]}`;
  let hour = Number(match[4]);
  const minute = match[5];
  const suffix = hour >= 12 ? 'pm' : 'am';
  hour = hour % 12 || 12;
  const kickoff = minute === '00' ? `${hour} ${suffix}` : `${hour}:${minute} ${suffix}`;
  return { when, kickoff };
}

function sideOf(homeAwayType: number): 'Home' | 'Away' | '' {
  if (homeAwayType === 1) return 'Home';
  if (homeAwayType === 0) return 'Away';
  return '';
}

function shortSchool(name: string) {
  return name.replace(/ High School$/i, '').trim();
}

function resultOf(code: string | null | undefined): GameResult['result'] {
  if (code === 'W') return 'won';
  if (code === 'L') return 'lost';
  return 'tied';
}

function fromGlance(game: GlanceGame, schoolId: string): { us: GlanceTeam; opp: GlanceTeam } | null {
  const us = game.teams.find((team) => team.teamId === schoolId);
  const opp = game.teams.find((team) => team.teamId !== schoolId);
  if (!us || !opp) return null;
  return { us, opp };
}

type NextPage = {
  props?: {
    pageProps?: {
      schoolId?: string;
      teamContext?: { data?: { schoolMascotUrl?: string; schoolColor1?: string } };
      featuredGameData?: {
        date?: string;
        hasResult?: boolean;
        teams?: { teamId: string; name: string; homeAwayType: number }[];
      };
      wallCards?: { schedule?: { data?: GlanceGame[] } };
    };
  };
};

function parseNextData(html: string): NextPage | null {
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
  if (match) {
    try {
      const classic = JSON.parse(match[1]) as NextPage;
      if (classic.props?.pageProps?.wallCards?.schedule?.data?.length) return classic;
    } catch {
      /* The current MaxPreps page keeps the same schedule object in the flight payload. */
    }
  }
  const flight = pagePropsFromFlight(html);
  return flight ? { props: { pageProps: flight } } : null;
}

function decodeFlightString(html: string) {
  const marker = 'self.__next_f.push([1,"';
  const start = html.indexOf(marker);
  if (start < 0) return '';
  let out = '';
  for (let i = start + marker.length; i < html.length; i++) {
    const ch = html[i];
    if (ch === '\\') {
      const next = html[i + 1];
      if (next === 'n') out += '\n';
      else if (next === 'r') out += '\r';
      else if (next === 't') out += '\t';
      else if (next === 'u') {
        out += String.fromCharCode(Number.parseInt(html.slice(i + 2, i + 6), 16));
        i += 4;
      } else out += next ?? '';
      i += 1;
      continue;
    }
    if (ch === '"') break;
    out += ch;
  }
  return out;
}

function jsonObjectAt(text: string, start: number) {
  let depth = 0;
  let quote = false;
  let escape = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') quote = false;
      continue;
    }
    if (ch === '"') quote = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1)) as { data?: GlanceGame[] };
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function pagePropsFromFlight(html: string): NonNullable<NonNullable<NextPage['props']>['pageProps']> | null {
  const text = decodeFlightString(html);
  const titleAt = text.indexOf('"title":"Schedule at a Glance"');
  const scheduleAt = titleAt >= 0 ? text.lastIndexOf('"schedule":', titleAt) : text.indexOf('"schedule":');
  if (scheduleAt < 0) return null;
  const brace = text.indexOf('{', scheduleAt);
  const schedule = brace >= 0 ? jsonObjectAt(text, brace) : null;
  const games = schedule?.data?.filter((game) => game?.teams?.length && game.timestamp);
  if (!games?.length) return null;
  const schoolId = html.match(/maxpreps_school_id" content="([^"]+)"/)?.[1]
    || games[0].teams.find((team) => team.teamId)?.teamId
    || '';
  const us = games.flatMap((game) => game.teams).find((team) => team.teamId === schoolId);
  return {
    schoolId,
    teamContext: {
      data: {
        schoolMascotUrl: us?.mascotUrl,
        schoolColor1: us?.schoolColor || html.match(/"mpacolor1":"([0-9A-Fa-f]+)"/)?.[1],
      },
    },
    wallCards: { schedule: { data: games } },
  };
}

function decodeHtml(value: string) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function cleanHighlightTitle(label: string) {
  return decodeHtml(label)
    .replace(/\s*[—–-]\s*(?:Texan Live|Dave Campbell'?s Texas Sports|Vype Broadcast|Rudder)\s*$/i, '')
    .replace(/^(Game Teaser|Team Highlights|Highlights|Game Recap):\s*/i, '')
    .replace(/\s*Varsity (?:Boys )?Football\s*/i, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function highlightKind(label: string) {
  const text = label.toLowerCase();
  if (text.includes('game teaser')) return 'Teaser';
  if (text.includes('game recap')) return 'Recap';
  if (text.includes('team highlights') || text.includes('highlights')) return 'Highlights';
  return 'Clip';
}

const highlightKindRank: Record<string, number> = {
  Teaser: 0,
  Highlights: 1,
  Recap: 2,
  Clip: 3,
};

/** Pull recent football highlight cards from an NFHS Network school page. */
export function parseNfhsHighlights(html: string, limit = 3): GameHighlight[] {
  const pattern =
    /href="(\/highlights\/hlt[a-z0-9]+)"[^>]*aria-label="([^"]+)"[\s\S]{0,2200}?url\((https:\/\/(?:delivery\.vod|recaps)\.nfhsnetwork\.com[^)\s"]+)/gi;
  const seen = new Set<string>();
  const items: GameHighlight[] = [];
  for (const match of html.matchAll(pattern)) {
    const path = match[1];
    const label = decodeHtml(match[2]);
    const image = match[3];
    if (seen.has(path)) continue;
    if (!/football/i.test(label)) continue;
    if (!/game teaser|highlights|game recap/i.test(label)) continue;
    seen.add(path);
    items.push({
      id: path.replace('/highlights/', ''),
      title: cleanHighlightTitle(label),
      href: `https://www.nfhsnetwork.com${path}`,
      image,
      kind: highlightKind(label),
    });
  }
  items.sort((a, b) => (highlightKindRank[a.kind] ?? 9) - (highlightKindRank[b.kind] ?? 9));
  return items.slice(0, limit);
}

export function parseTeamBoard(html: string, school: (typeof footballSchools)[number]): SchoolScore | null {
  const data = parseNextData(html);
  const page = data?.props?.pageProps;
  const schoolId = page?.schoolId;
  const games = page?.wallCards?.schedule?.data;
  if (!schoolId || !games?.length) return null;

  const logo = page.teamContext?.data?.schoolMascotUrl || school.logo || '';
  const color = page.teamContext?.data?.schoolColor1
    ? `#${page.teamContext.data.schoolColor1.replace(/^#/, '')}`
    : school.color || '#10281f';

  const finished = [...games].filter((game) => game.hasResult && !gameIsLive(game)).reverse();
  const liveSource = games.find((game) => gameIsLive(game));
  const upcoming = games.find((game) => !game.hasResult && !gameIsLive(game));

  let last: GameResult | null = null;
  for (const game of finished) {
    const pair = fromGlance(game, schoolId);
    if (!pair || pair.us.score == null || pair.opp.score == null) continue;
    const stamp = stampParts(game.timestamp);
    last = {
      opponent: shortSchool(pair.opp.schoolName),
      schoolScore: Number(pair.us.score),
      opponentScore: Number(pair.opp.score),
      result: resultOf(pair.us.result),
      when: stamp.when,
      kickoff: stamp.kickoff,
      place: '',
      side: sideOf(game.homeAwayType),
      at: game.timestamp,
    };
    break;
  }

  let live: SchoolScore['live'] = null;
  if (liveSource) {
    const pair = fromGlance(liveSource, schoolId);
    if (pair) {
      const stamp = stampParts(liveSource.timestamp);
      const schoolScore = pair.us.score == null ? null : Number(pair.us.score);
      const opponentScore = pair.opp.score == null ? null : Number(pair.opp.score);
      live = {
        opponent: shortSchool(pair.opp.schoolName),
        schoolScore: Number.isFinite(schoolScore) ? schoolScore : null,
        opponentScore: Number.isFinite(opponentScore) ? opponentScore : null,
        when: stamp.when,
        kickoff: stamp.kickoff,
        side: sideOf(liveSource.homeAwayType),
      };
    }
  }

  let next: UpcomingGame | null = null;
  if (upcoming) {
    const pair = fromGlance(upcoming, schoolId);
    if (pair) {
      const stamp = stampParts(upcoming.timestamp);
      next = {
        opponent: shortSchool(pair.opp.schoolName),
        when: stamp.when,
        kickoff: stamp.kickoff,
        side: sideOf(upcoming.homeAwayType),
        at: upcoming.timestamp,
      };
    }
  } else if (page.featuredGameData && !page.featuredGameData.hasResult && page.featuredGameData.teams?.length) {
    const featured = page.featuredGameData;
    const us = featured.teams.find((team) => team.teamId === schoolId);
    const opp = featured.teams.find((team) => team.teamId !== schoolId);
    if (us && opp && featured.date) {
      const stamp = stampParts(featured.date);
      next = {
        opponent: shortSchool(opp.name),
        when: stamp.when,
        kickoff: stamp.kickoff,
        side: sideOf(us.homeAwayType),
        at: featured.date,
      };
    }
  }

  if (!last && !next && !live) return null;

  return {
    ...school,
    logo,
    color,
    last,
    next,
    live,
    highlights: [],
    opponent: last?.opponent ?? '',
    schoolScore: last?.schoolScore ?? 0,
    opponentScore: last?.opponentScore ?? 0,
    result: last?.result ?? '',
    when: last?.when ?? next?.when ?? '',
    kickoff: last?.kickoff ?? next?.kickoff ?? '',
    place: last?.place ?? '',
    side: last?.side ?? next?.side ?? '',
  };
}

/** @deprecated Prefer parseTeamBoard. Kept for the old Last Game HTML copy. */
export function parseLatestGame(html: string, school: (typeof footballSchools)[number]): SchoolScore | null {
  return parseTeamBoard(html, school);
}

async function loadHighlights(watch: string) {
  const response = await fetch(watch, { headers, signal: AbortSignal.timeout(8000) });
  if (!response.ok) return [] as GameHighlight[];
  return parseNfhsHighlights(await response.text(), 3);
}

async function loadSchool(school: (typeof footballSchools)[number]) {
  const [boardResponse, highlights] = await Promise.all([
    fetch(school.href, { headers, signal: AbortSignal.timeout(8000) }),
    loadHighlights(school.watch).catch(() => [] as GameHighlight[]),
  ]);
  if (!boardResponse.ok) throw new Error(`${school.school} ${boardResponse.status}`);
  const board = parseTeamBoard(await boardResponse.text(), school);
  if (!board) return null;
  return { ...board, highlights };
}

const sportCache = new Map<string, { at: number; value: SchoolScore[] }>();

export function sportBoardHref(href: string, sport: 'football' | 'basketball') {
  return href.replace(/\/(?:football|basketball)\/?$/i, `/${sport}/`);
}

async function loadSport(school: (typeof footballSchools)[number], sport: 'football' | 'basketball') {
  const href = sportBoardHref(school.href, sport);
  const response = await fetch(href, { headers, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`${school.school} ${sport} ${response.status}`);
  const board = parseTeamBoard(await response.text(), { ...school, href });
  if (!board) return null;
  if (sport !== 'football') return { ...board, highlights: [] };
  const highlights = await loadHighlights(school.watch).catch(() => [] as GameHighlight[]);
  return { ...board, highlights };
}

export async function getSportScores(sport: 'football' | 'basketball', maxAgeMs = 60_000): Promise<SchoolScore[]> {
  const hit = sportCache.get(sport);
  if (hit && hit.value.length && Date.now() - hit.at < maxAgeMs) return hit.value;
  const scores = (await Promise.all(footballSchools.map((school) => loadSport(school, sport).catch(() => null)))).filter(
    (score): score is SchoolScore => score !== null,
  );
  if (scores.length) sportCache.set(sport, { at: Date.now(), value: scores });
  return scores.length ? scores : hit?.value ?? [];
}

export function scoreboardHasLive(groups: SchoolScore[][]) {
  return groups.some((group) => group.some((score) => score.live));
}

type ScoreCardSource = Pick<SchoolScore, 'school' | 'live' | 'last' | 'next'> & { id?: string };

function schoolIdFor(score: ScoreCardSource) {
  if (score.id) return score.id;
  return footballSchools.find((school) => school.school === score.school)?.id || '';
}

export function scoreCardLine(score: ScoreCardSource) {
  if (score.live) {
    return `Live ${score.live.schoolScore ?? '–'}–${score.live.opponentScore ?? '–'} ${score.live.opponent}`;
  }
  if (score.last) {
    const mark = score.last.result === 'won' ? 'W' : score.last.result === 'lost' ? 'L' : 'T';
    return `${mark} ${score.last.schoolScore}–${score.last.opponentScore} ${score.last.opponent}`;
  }
  if (score.next) return `${score.next.side === 'Away' ? '@' : 'vs'} ${score.next.opponent}`;
  return '';
}

/** Earliest scheduled games already on the scoreboard, matchup plus date and time. */
export function nextScheduledGames(groups: ScoreCardSource[][], limit = 3) {
  const rows = groups.flatMap((group) =>
    group.flatMap((score) => {
      const next = score.next;
      if (!next?.opponent) return [];
      const matchup = `${next.side === 'Away' ? '@' : 'vs'} ${next.opponent}`;
      const when = [next.when, next.kickoff].filter(Boolean).join(', ');
      return [{ id: schoolIdFor(score), school: score.school, line: [matchup, when].filter(Boolean).join(' · '), at: next.at || next.when }];
    }),
  );
  rows.sort((a, b) => a.at.localeCompare(b.at) || a.school.localeCompare(b.school));
  return rows.slice(0, limit).map(({ id, school, line }) => ({ id, school, line }));
}

/**
 * Homepage scores card. Listed results stay as they are. When none of those
 * lines exist, the next scheduled games from the same scoreboard data fill the card.
 */
export function homepageScoreCards(primary: ScoreCardSource[], schedules: ScoreCardSource[][] = [primary]) {
  const results = schedules.flatMap((group) =>
    group.flatMap((score) => {
      if (!score.live && !score.last) return [];
      const line = scoreCardLine({ ...score, next: null });
      if (!line) return [];
      const at = score.live ? '9999-99-99' : score.last?.at || score.last?.when || '';
      return [{ id: schoolIdFor(score), school: score.school, line, at }];
    }),
  );
  results.sort((a, b) => b.at.localeCompare(a.at) || a.school.localeCompare(b.school));
  const listed = results.slice(0, 3).map(({ id, school, line }) => ({ id, school, line }));
  return listed.length ? listed : nextScheduledGames(schedules.length ? schedules : [primary], 3);
}

export async function getFridayScores(): Promise<SchoolScore[]> {
  if (cache.value.length && Date.now() - cache.at < 10 * 60 * 1000) return cache.value;
  const scores = (
    await Promise.all(footballSchools.map((school) => loadSchool(school).catch(() => null)))
  ).filter((score): score is SchoolScore => score !== null);
  if (scores.length) {
    cache.at = Date.now();
    cache.value = scores;
  }
  return scores.length ? scores : cache.value;
}
