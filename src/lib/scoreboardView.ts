import type { GameHighlight, SchoolScore } from './fridayScores.ts';
import type { CollegeScore } from './collegeScores.ts';

/** One team row in a scoreboard card. */
export type ScoreRow = { name: string; score: number | null; winner: boolean };

/** Display model shared by the high school and college cards on /scores. */
export type ScoreCardView = {
  key: string;
  /** Filter key: a county school id, or "college". */
  school: string;
  sport: 'football' | 'basketball';
  name: string;
  mascot: string;
  sub: string;
  logo: string;
  color: string;
  status: 'live' | 'final' | 'upcoming' | 'none';
  /** W, L, or T for a final. */
  mark: string;
  rows: ScoreRow[];
  /** Short line under the score: "Final · Nov 21 · Home". */
  detail: string;
  next: string;
  links: { label: string; href: string }[];
  video: { href: string; kind: string } | null;
};

export type GameVideoView = GameHighlight & {
  school: string;
  schoolName: string;
  color: string;
  sport: 'football';
  note: string;
  matchup: string;
};

type CountySchool = { id: string; school: string; mascot: string; href: string; watch: string };

const shortMonth = (month: string) => (month === 'September' ? 'Sept' : month.slice(0, 3));

/** "December 18, 2026" -> "Dec 18". Anything else passes through. */
export function shortWhen(when: string) {
  const match = when.match(/^([A-Z][a-z]+) (\d{1,2}), \d{4}$/);
  return match ? `${shortMonth(match[1])} ${match[2]}` : when;
}

function versus(side: string, opponent: string) {
  return `${side === 'Away' ? '@' : 'vs'} ${opponent}`;
}

function nextLine(next: { opponent: string; when: string; kickoff: string; side: string } | null | undefined) {
  if (!next?.opponent) return '';
  const when = [shortWhen(next.when), next.kickoff].filter(Boolean).join(', ');
  return [versus(next.side, next.opponent), when].filter(Boolean).join(' · ');
}

function markOf(result: string) {
  if (result === 'won') return 'W';
  if (result === 'lost') return 'L';
  return 'T';
}

function finalRows(us: string, ourScore: number, opponent: string, theirScore: number): ScoreRow[] {
  return [
    { name: us, score: ourScore, winner: ourScore > theirScore },
    { name: opponent, score: theirScore, winner: theirScore > ourScore },
  ];
}

export function schoolCard(
  board: { school: CountySchool; score?: SchoolScore; logo: string; color: string; highlights: GameHighlight[] },
  sport: 'football' | 'basketball',
): ScoreCardView {
  const { school, score } = board;
  const maxpreps = score?.href || school.href;
  const clip = board.highlights[0];
  const base = {
    key: `${sport}-${school.id}`,
    school: school.id,
    sport,
    name: school.school,
    mascot: school.mascot,
    sub: sport === 'football' ? 'Varsity football' : 'Varsity basketball',
    logo: board.logo,
    color: board.color,
    next: nextLine(score?.next),
    links: [
      { label: 'MaxPreps', href: maxpreps },
      { label: 'NFHS Network', href: school.watch },
    ],
    video: clip ? { href: clip.href, kind: clip.kind } : null,
  };
  const live = score?.live;
  if (live) {
    return {
      ...base,
      status: 'live',
      mark: '',
      rows: [
        { name: school.school, score: live.schoolScore, winner: false },
        { name: live.opponent, score: live.opponentScore, winner: false },
      ],
      detail: ['Live', versus(live.side, live.opponent)].join(' · '),
    };
  }
  const last = score?.last;
  if (last) {
    return {
      ...base,
      status: 'final',
      mark: markOf(last.result),
      rows: finalRows(school.school, last.schoolScore, last.opponent, last.opponentScore),
      detail: ['Final', shortWhen(last.when), last.side].filter(Boolean).join(' · '),
    };
  }
  return { ...base, status: base.next ? 'upcoming' : 'none', mark: '', rows: [], detail: '' };
}

export function collegeCard(team: CollegeScore): ScoreCardView {
  const base = {
    key: `college-${team.id}`,
    school: 'college',
    sport: 'football' as const,
    name: team.school,
    mascot: team.mascot,
    sub: [team.record, team.standing].filter(Boolean).join(' · '),
    logo: team.logo,
    color: team.color,
    next: nextLine(team.next),
    links: [{ label: 'ESPN', href: team.href }],
    video: null,
  };
  const last = team.last;
  if (!last) return { ...base, status: base.next ? 'upcoming' : 'none', mark: '', rows: [], detail: '' };
  if (team.live) {
    return {
      ...base,
      status: 'live',
      mark: '',
      rows: [
        { name: team.school, score: last.schoolScore, winner: false },
        { name: last.opponent, score: last.opponentScore, winner: false },
      ],
      detail: ['Live', last.detail, last.side].filter(Boolean).join(' · '),
    };
  }
  return {
    ...base,
    status: 'final',
    mark: markOf(last.result),
    rows: finalRows(team.school, last.schoolScore, last.opponent, last.opponentScore),
    detail: [last.detail || 'Final', shortWhen(last.when), last.side].filter(Boolean).join(' · '),
  };
}

/** Upload stamp NFHS puts in its thumbnail file name (ppv2_YYYYMMDDhhmmss...). Used only to order clips. */
export function clipStamp(image: string) {
  return image.match(/ppv2_(\d{14})/)?.[1] ?? '';
}

/** Split an NFHS clip title into a short matchup and an optional note such as "2026 UIL Playoffs". */
export function clipTitle(title: string) {
  let text = title
    .replace(/\s+[—–]\s+[^—–]+$/, '')
    .replace(/\s+-\s+[A-Z][\w.' ]{0,24}$/, '')
    .replace(/\s+High School\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  let note = '';
  const playoffs = text.match(/^(.*?Playoffs)\s+(.+)$/i);
  if (playoffs) {
    note = playoffs[1].replace(/\s*Football\s*/i, ' ').replace(/\s+/g, ' ').trim();
    text = playoffs[2];
  }
  return { matchup: text || title, note };
}

/** Every NFHS clip already attached to the football boards, newest upload first, one card per clip. */
export function gameVideos(
  boards: { school: CountySchool; color: string; highlights: GameHighlight[] }[],
): GameVideoView[] {
  const seen = new Set<string>();
  const clips: (GameVideoView & { order: number })[] = [];
  boards.forEach((board) => {
    board.highlights.forEach((clip, index) => {
      if (seen.has(clip.id)) return;
      seen.add(clip.id);
      const { matchup, note } = clipTitle(clip.title);
      clips.push({
        ...clip,
        school: board.school.id,
        schoolName: board.school.school,
        color: board.color,
        sport: 'football',
        note,
        matchup,
        order: index,
      });
    });
  });
  clips.sort((a, b) => clipStamp(b.image).localeCompare(clipStamp(a.image)) || a.order - b.order);
  return clips.map(({ order: _order, ...clip }) => clip);
}
