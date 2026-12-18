/**
 * Texas Lottery draw games: Powerball, Mega Millions, Lotto Texas,
 * Texas Two Step, and Cash Five.
 *
 * Every number comes from the Texas Lottery's own public files:
 * - the per-game winning-number CSVs (draw history),
 * - the homepage (estimated jackpots, next draw dates, latest balls),
 * - the latest-results RSS feed (a second copy of jackpots and latest balls).
 *
 * Nothing here invents a number. When a source is missing, the field is null
 * and the page says so, or the caller keeps the last good snapshot.
 *
 * This file has no Astro or Cloudflare imports, so node:test, the build, the
 * worker cron, and the browser can all use it.
 */

export type LotteryGameId = 'powerball' | 'mega-millions' | 'lotto-texas' | 'texas-two-step' | 'cash-five';

export type LotteryDraw = {
  /** YYYY-MM-DD, the drawing date in Texas. */
  date: string;
  /** Main numbers, low to high, the way the Texas Lottery displays them. */
  numbers: number[];
  /** Powerball, Mega Ball, or Bonus Ball. */
  bonus: number | null;
  /** Power Play or Megaplier, when the source lists one. */
  multiplier: number | null;
};

export type LotteryGame = {
  id: LotteryGameId;
  name: string;
  /** "jackpot" rolls. "top-prize" is a fixed top prize (Cash Five). */
  prizeKind: 'jackpot' | 'top-prize';
  /** Wording from the official page, e.g. "Est. Annuitized Jackpot", "Advertised Jackpot", "Top Prize". */
  prizeLabel: string | null;
  /** Official wording, e.g. "$70 Million". */
  prizeText: string | null;
  /** Dollars. */
  prizeAmount: number | null;
  cashValueText: string | null;
  /** YYYY-MM-DD the prize above is for. */
  nextDraw: string | null;
  /** Newest first. */
  draws: LotteryDraw[];
};

export type LotterySnapshot = {
  fetchedAt: string;
  games: LotteryGame[];
};

export type LotteryGameInfo = {
  id: LotteryGameId;
  name: string;
  slug: string;
  csv: string;
  page: string;
  mainCount: number;
  bonusName: string | null;
  multiplierName: string | null;
  prizeKind: 'jackpot' | 'top-prize';
  /** 0 = Sunday. From the official "How to play" pages. */
  drawDays: number[];
  scheduleText: string;
};

export const TEXAS_LOTTERY_HOME = 'https://www.texaslottery.com/export/sites/lottery/index.html';
export const TEXAS_LOTTERY_RSS = 'https://www.texaslottery.com/export/sites/lottery/rss/tlc_latest.xml';
export const TEXAS_LOTTERY_CLAIM = 'https://www.texaslottery.com/export/sites/lottery/Winners/Claim_Your_Prize/index.html';
export const TEXAS_LOTTERY_CLAIM_CENTERS =
  'https://www.texaslottery.com/export/sites/lottery/About_Us/Agency_Directory/Claim_Center_Locations.html';
export const TEXAS_LOTTERY_RETAILERS = 'https://www.texaslottery.com/opencms/Games/Scratch_Offs/Retailer_Locator.jsp';
export const TEXAS_LOTTERY_SCHEDULE = 'https://www.texaslottery.com/export/sites/lottery/Games/Drawing_Schedule/index.html';
export const TEXAS_LOTTERY_RESPONSIBLE =
  'https://www.texaslottery.com/export/sites/lottery/Social_Responsibility/responsible_gambling/index.html';
/** Every game page says drawings are at 10:12 p.m. Central. */
export const DRAW_TIME_TEXT = '10:12 p.m. CT';
export const LOTTERY_KV_KEY = 'lottery:latest';
export const HISTORY_LENGTH = 10;

const BASE = 'https://www.texaslottery.com/export/sites/lottery/Games';

export const LOTTERY_GAMES: LotteryGameInfo[] = [
  {
    id: 'powerball',
    name: 'Powerball',
    slug: 'Powerball',
    csv: `${BASE}/Powerball/Winning_Numbers/powerball.csv`,
    page: `${BASE}/Powerball/index.html`,
    mainCount: 5,
    bonusName: 'Powerball',
    multiplierName: 'Power Play',
    prizeKind: 'jackpot',
    drawDays: [1, 3, 6],
    scheduleText: 'Monday, Wednesday and Saturday',
  },
  {
    id: 'mega-millions',
    name: 'Mega Millions',
    slug: 'Mega_Millions',
    csv: `${BASE}/Mega_Millions/Winning_Numbers/megamillions.csv`,
    page: `${BASE}/Mega_Millions/index.html`,
    mainCount: 5,
    bonusName: 'Mega Ball',
    multiplierName: 'Megaplier',
    prizeKind: 'jackpot',
    drawDays: [2, 5],
    scheduleText: 'Tuesday and Friday',
  },
  {
    id: 'lotto-texas',
    name: 'Lotto Texas',
    slug: 'Lotto_Texas',
    csv: `${BASE}/Lotto_Texas/Winning_Numbers/lottotexas.csv`,
    page: `${BASE}/Lotto_Texas/index.html`,
    mainCount: 6,
    bonusName: null,
    multiplierName: null,
    prizeKind: 'jackpot',
    drawDays: [1, 3, 6],
    scheduleText: 'Monday, Wednesday and Saturday',
  },
  {
    id: 'texas-two-step',
    name: 'Texas Two Step',
    slug: 'Texas_Two_Step',
    csv: `${BASE}/Texas_Two_Step/Winning_Numbers/texastwostep.csv`,
    page: `${BASE}/Texas_Two_Step/index.html`,
    mainCount: 4,
    bonusName: 'Bonus Ball',
    multiplierName: null,
    prizeKind: 'jackpot',
    drawDays: [1, 4],
    scheduleText: 'Monday and Thursday',
  },
  {
    id: 'cash-five',
    name: 'Cash Five',
    slug: 'Cash_Five',
    csv: `${BASE}/Cash_Five/Winning_Numbers/cashfive.csv`,
    page: `${BASE}/Cash_Five/index.html`,
    mainCount: 5,
    bonusName: null,
    multiplierName: null,
    prizeKind: 'top-prize',
    drawDays: [1, 2, 3, 4, 5, 6],
    scheduleText: 'Monday through Saturday',
  },
];

export function gameInfo(id: LotteryGameId) {
  const info = LOTTERY_GAMES.find((game) => game.id === id);
  if (!info) throw new Error(`Unknown lottery game ${id}`);
  return info;
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

/** "12/18/2026" → "2026-12-18". */
export function usDate(text: string): string | null {
  const match = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(text);
  if (!match) return null;
  return isoDate(Number(match[3]), Number(match[1]), Number(match[2]));
}

function isoDate(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1990) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}

function ball(text: string | undefined): number | null {
  if (text == null) return null;
  const trimmed = text.trim();
  if (!/^\d{1,2}$/.test(trimmed)) return null;
  return Number(trimmed);
}

/**
 * One official CSV: `Game,Month,Day,Year,n1..nk[,bonus][,multiplier]`.
 * Returns the newest `limit` draws, newest first. Bad rows are skipped.
 */
export function parseLotteryCsv(text: string, info: LotteryGameInfo, limit = HISTORY_LENGTH): LotteryDraw[] {
  const draws: LotteryDraw[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const fields = line.split(',').map((field) => field.trim());
    if (fields[0].toLowerCase() !== info.name.toLowerCase()) continue;
    const date = isoDate(Number(fields[3]), Number(fields[1]), Number(fields[2]));
    if (!date) continue;
    const numbers = fields.slice(4, 4 + info.mainCount).map(ball);
    if (numbers.length !== info.mainCount || numbers.some((value) => value == null)) continue;
    let index = 4 + info.mainCount;
    let bonus: number | null = null;
    if (info.bonusName) {
      bonus = ball(fields[index]);
      if (bonus == null) continue;
      index += 1;
    }
    const multiplier = info.multiplierName ? ball(fields[index]) : null;
    draws.push({ date, numbers: (numbers as number[]).sort((a, b) => a - b), bonus, multiplier });
  }
  draws.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const seen = new Set<string>();
  return draws.filter((draw) => (seen.has(draw.date) ? false : (seen.add(draw.date), true))).slice(0, limit);
}

/** "$60 Million" → 60000000, "$1.35 Million" → 1350000, "$25,000" → 25000. */
export function parsePrizeAmount(text: string | null | undefined): number | null {
  if (!text) return null;
  const match = /\$\s*([\d,]+(?:\.\d+)?)\s*(million|billion|thousand)?/i.exec(text);
  if (!match) return null;
  const base = Number(match[1].replace(/,/g, ''));
  if (!Number.isFinite(base) || base <= 0) return null;
  const unit = (match[2] ?? '').toLowerCase();
  const scale = unit === 'billion' ? 1e9 : unit === 'million' ? 1e6 : unit === 'thousand' ? 1e3 : 1;
  return Math.round(base * scale);
}

function decode(text: string) {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&reg;|&trade;/g, '')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function plain(html: string) {
  return decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

export type HomepageGame = {
  slug: string;
  prizeLabel: string | null;
  prizeText: string | null;
  cashValueText: string | null;
  nextDraw: string | null;
  resultsDate: string | null;
  numbers: number[];
  bonus: number | null;
  multiplier: number | null;
};

/**
 * The Texas Lottery homepage. The live tiles sit in #GamesGrid. Older copies
 * of the same tiles sit inside HTML comments higher on the page, so comments
 * are removed first.
 */
export function parseLotteryHomepage(html: string): HomepageGame[] {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  const gridAt = clean.indexOf('id="GamesGrid"');
  const body = gridAt >= 0 ? clean.slice(gridAt) : clean;
  const found: HomepageGame[] = [];
  const tile = /<a[^>]+href="[^"]*\/Games\/([A-Za-z_]+)\/index\.html"[^>]*>([\s\S]*?)<\/a>/g;
  for (const match of body.matchAll(tile)) {
    const slug = match[1];
    const block = match[2];
    if (!/homePageCell/.test(block)) continue;
    if (found.some((game) => game.slug === slug)) continue;
    const headline = /<p[^>]*>([^<]*)<\/p>\s*<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(block);
    const prizeLabel = headline ? plain(headline[1]).replace(/:$/, '') || null : null;
    const prizeText = headline ? plain(headline[2]) || null : null;
    const cash = /Cash Value:\s*<strong>([\s\S]*?)<\/strong>/i.exec(block);
    const next = /Next Draw:\s*<strong>([\s\S]*?)<\/strong>/i.exec(block);
    const results = /Results for:?\s*<strong>([\s\S]*?)<\/strong>/i.exec(block);
    const list = /<ol[^>]*winningNumberBalls[^>]*>([\s\S]*?)<\/ol>/i.exec(block);
    const numbers: number[] = [];
    let bonus: number | null = null;
    if (list) {
      for (const item of list[1].matchAll(/<span(?:\s+class="([^"]*)")?[^>]*>\s*(\d{1,2})\s*<\/span>/g)) {
        const value = Number(item[2]);
        if (item[1] && /powerball|megaball|bonusball/i.test(item[1])) bonus = value;
        else if (!item[1]) numbers.push(value);
      }
    }
    const multiplier = /(?:Power Play|Megaplier)\s*X?\s*<strong>\s*(\d{1,2})\s*<\/strong>/i.exec(block);
    found.push({
      slug,
      prizeLabel,
      prizeText,
      cashValueText: cash ? plain(cash[1]) || null : null,
      nextDraw: next ? usDate(plain(next[1])) : null,
      resultsDate: results ? usDate(plain(results[1])) : null,
      numbers: numbers.sort((a, b) => a - b),
      bonus,
      multiplier: multiplier ? Number(multiplier[1]) : null,
    });
  }
  return found;
}

export type RssGame = {
  name: string;
  latest: LotteryDraw | null;
  prizeLabel: string | null;
  prizeText: string | null;
  cashValueText: string | null;
  nextDraw: string | null;
};

/** tlc_latest.xml: one item for the latest numbers, one for the next jackpot. */
export function parseLotteryRss(xml: string): RssGame[] {
  const byName = new Map<string, RssGame>();
  const entry = (name: string) => {
    let game = byName.get(name);
    if (!game) {
      game = { name, latest: null, prizeLabel: null, prizeText: null, cashValueText: null, nextDraw: null };
      byName.set(name, game);
    }
    return game;
  };
  for (const item of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const title = plain(/<title>([\s\S]*?)<\/title>/.exec(item[1])?.[1] ?? '');
    const description = plain(/<description>([\s\S]*?)<\/description>/.exec(item[1])?.[1] ?? '');
    const numbersTitle = /^(.+?) Winning Numbers for (\d{1,2}\/\d{1,2}\/\d{4})$/.exec(title);
    if (numbersTitle) {
      const info = LOTTERY_GAMES.find((game) => game.name === numbersTitle[1]);
      const date = usDate(numbersTitle[2]);
      if (!info || !date) continue;
      const [mainPart, ...rest] = description.split(/\s+(?=[A-Za-z])/);
      const numbers = mainPart.split('-').map((value) => ball(value));
      if (numbers.length !== info.mainCount || numbers.some((value) => value == null)) continue;
      const tail = rest.join(' ');
      const bonusMatch = /(?:Powerball|MegaBall|Mega Ball|Bonus Ball)\s+(\d{1,2})/i.exec(tail);
      const multMatch = /(?:Power Play|Megaplier)\s+(\d{1,2})/i.exec(tail);
      if (info.bonusName && !bonusMatch) continue;
      entry(info.name).latest = {
        date,
        numbers: (numbers as number[]).sort((a, b) => a - b),
        bonus: bonusMatch ? Number(bonusMatch[1]) : null,
        multiplier: multMatch ? Number(multMatch[1]) : null,
      };
      continue;
    }
    const prizeTitle = /^(.+?) (Estimated|Advertised) Jackpot for (\d{1,2}\/\d{1,2}\/\d{4})$/.exec(title);
    if (prizeTitle) {
      const info = LOTTERY_GAMES.find((game) => game.name === prizeTitle[1]);
      if (!info) continue;
      const annuity = /Annuitized:\s*(\$[\d.,]+(?:\s+(?:Million|Billion))?)/i.exec(description);
      const cash = /Cash Value:\s*(\$[\d.,]+(?:\s+(?:Million|Billion))?)/i.exec(description);
      const lone = /^(\$[\d.,]+(?:\s+(?:Million|Billion))?)$/i.exec(description);
      const prizeText = annuity?.[1] ?? lone?.[1] ?? null;
      if (!prizeText) continue;
      const game = entry(info.name);
      game.prizeLabel = prizeTitle[2] === 'Estimated' ? 'Est. Annuitized Jackpot' : 'Advertised Jackpot';
      game.prizeText = prizeText;
      game.cashValueText = cash?.[1] ?? null;
      game.nextDraw = usDate(prizeTitle[3]);
    }
  }
  return [...byName.values()];
}

/** Next scheduled draw after a date, from the official weekly schedule. */
export function nextScheduledDraw(after: string, drawDays: number[]): string | null {
  const [year, month, day] = after.split('-').map(Number);
  if (!year || !month || !day || !drawDays.length) return null;
  const start = Date.UTC(year, month - 1, day, 12);
  for (let step = 1; step <= 8; step += 1) {
    const date = new Date(start + step * 86_400_000);
    if (drawDays.includes(date.getUTCDay())) {
      return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
    }
  }
  return null;
}

function sameDraw(a: LotteryDraw, b: LotteryDraw) {
  return a.date === b.date && a.numbers.join() === b.numbers.join() && a.bonus === b.bonus;
}

export type LotterySources = {
  csv: Partial<Record<LotteryGameId, string | null>>;
  homepage: string | null;
  rss: string | null;
};

/**
 * Builds one snapshot from whatever sources answered. The CSV gives history.
 * The homepage, then RSS, can add a newer latest draw and the jackpot.
 */
export function buildLotterySnapshot(sources: LotterySources, fetchedAt: string): LotterySnapshot {
  const homepage = sources.homepage ? parseLotteryHomepage(sources.homepage) : [];
  const rss = sources.rss ? parseLotteryRss(sources.rss) : [];
  const games = LOTTERY_GAMES.map((info): LotteryGame => {
    const csvText = sources.csv[info.id];
    let draws = csvText ? parseLotteryCsv(csvText, info) : [];
    const home = homepage.find((game) => game.slug === info.slug);
    const feed = rss.find((game) => game.name === info.name);

    const extras: LotteryDraw[] = [];
    if (home?.resultsDate && home.numbers.length === info.mainCount && (!info.bonusName || home.bonus != null)) {
      extras.push({ date: home.resultsDate, numbers: home.numbers, bonus: home.bonus, multiplier: home.multiplier });
    }
    if (feed?.latest) extras.push(feed.latest);
    for (const extra of extras) {
      const existing = draws.find((draw) => draw.date === extra.date);
      if (!existing) {
        draws = [extra, ...draws].sort((a, b) => (a.date < b.date ? 1 : -1));
      } else if (sameDraw(existing, extra) && existing.multiplier == null && extra.multiplier != null) {
        existing.multiplier = extra.multiplier;
      }
    }
    draws = draws.slice(0, HISTORY_LENGTH);

    const prizeText = home?.prizeText ?? feed?.prizeText ?? null;
    const latest = draws[0]?.date ?? null;
    let nextDraw = home?.nextDraw ?? feed?.nextDraw ?? null;
    if (!nextDraw && latest) nextDraw = nextScheduledDraw(latest, info.drawDays);
    return {
      id: info.id,
      name: info.name,
      prizeKind: info.prizeKind,
      prizeLabel: home?.prizeText ? home.prizeLabel : (feed?.prizeLabel ?? null),
      prizeText,
      prizeAmount: parsePrizeAmount(prizeText),
      cashValueText: home?.prizeText ? home.cashValueText : (feed?.cashValueText ?? null),
      nextDraw,
      draws,
    };
  });
  return { fetchedAt, games };
}

/**
 * Keeps the last good data for any game a fresh fetch could not fill. A stale
 * jackpot is kept only while its drawing is still ahead of the newest result.
 */
export function mergeLotterySnapshots(fresh: LotterySnapshot | null, previous: LotterySnapshot | null): LotterySnapshot | null {
  if (!fresh) return previous;
  if (!previous) return fresh;
  const games = LOTTERY_GAMES.map((info) => {
    const now = fresh.games.find((game) => game.id === info.id);
    const old = previous.games.find((game) => game.id === info.id);
    if (!now) return old;
    if (!old) return now;
    const draws = now.draws.length ? now.draws : old.draws;
    const latest = draws[0]?.date ?? '';
    const keepOldPrize = !now.prizeText && old.prizeText && old.nextDraw && old.nextDraw > latest;
    const merged: LotteryGame = keepOldPrize
      ? { ...now, draws, prizeLabel: old.prizeLabel, prizeText: old.prizeText, prizeAmount: old.prizeAmount, cashValueText: old.cashValueText, nextDraw: old.nextDraw }
      : { ...now, draws };
    if (!merged.nextDraw && latest) merged.nextDraw = nextScheduledDraw(latest, info.drawDays);
    return merged;
  }).filter((game): game is LotteryGame => Boolean(game));
  return { fetchedAt: fresh.fetchedAt, games };
}

export function isLotterySnapshot(value: unknown): value is LotterySnapshot {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as LotterySnapshot;
  if (typeof snapshot.fetchedAt !== 'string' || Number.isNaN(Date.parse(snapshot.fetchedAt))) return false;
  if (!Array.isArray(snapshot.games) || !snapshot.games.length) return false;
  return snapshot.games.every(
    (game) =>
      game &&
      typeof game === 'object' &&
      LOTTERY_GAMES.some((info) => info.id === game.id) &&
      Array.isArray(game.draws) &&
      game.draws.every(
        (draw) =>
          draw &&
          typeof draw.date === 'string' &&
          Array.isArray(draw.numbers) &&
          draw.numbers.every((value) => Number.isInteger(value)),
      ),
  );
}

/** A snapshot is worth showing when at least one game has a draw. */
export function hasLotteryDraws(snapshot: LotterySnapshot | null | undefined): snapshot is LotterySnapshot {
  return Boolean(snapshot && snapshot.games.some((game) => game.draws.length > 0));
}

/** Prefer whichever valid snapshot was fetched more recently. */
export function newerLotterySnapshot(a: LotterySnapshot | null | undefined, b: LotterySnapshot | null | undefined) {
  const left = hasLotteryDraws(a) ? a : null;
  const right = hasLotteryDraws(b) ? b : null;
  if (!left) return right;
  if (!right) return left;
  return Date.parse(right.fetchedAt) > Date.parse(left.fetchedAt) ? right : left;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

async function fetchText(fetchImpl: FetchLike, url: string, timeoutMs: number): Promise<string | null> {
  try {
    const response = await fetchImpl(url, {
      headers: {
        accept: 'text/html,text/csv,application/xml;q=0.9,*/*;q=0.8',
        'user-agent': 'Mozilla/5.0 (compatible; Bastropia/lottery; +https://bastropia.com/lottery)',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  }
}

/** Fetches every official source at once. Returns null when nothing usable came back. */
export async function fetchLotterySnapshot(
  fetchImpl: FetchLike = fetch,
  options: { timeoutMs?: number; now?: Date } = {},
): Promise<LotterySnapshot | null> {
  const timeoutMs = options.timeoutMs ?? 12_000;
  const [homepage, rss, ...csvs] = await Promise.all([
    fetchText(fetchImpl, TEXAS_LOTTERY_HOME, timeoutMs),
    fetchText(fetchImpl, TEXAS_LOTTERY_RSS, timeoutMs),
    ...LOTTERY_GAMES.map((game) => fetchText(fetchImpl, game.csv, timeoutMs)),
  ]);
  const csv: LotterySources['csv'] = {};
  LOTTERY_GAMES.forEach((game, index) => {
    csv[game.id] = csvs[index];
  });
  const snapshot = buildLotterySnapshot({ csv, homepage, rss }, (options.now ?? new Date()).toISOString());
  return hasLotteryDraws(snapshot) ? snapshot : null;
}

/** Live fetch merged over the fallback. Never throws. */
export async function loadLotterySnapshot(
  fallback: LotterySnapshot,
  fetchImpl: FetchLike = fetch,
  options: { timeoutMs?: number; now?: Date } = {},
): Promise<LotterySnapshot> {
  try {
    const fresh = await fetchLotterySnapshot(fetchImpl, options);
    return mergeLotterySnapshots(fresh, fallback) ?? fallback;
  } catch {
    return fallback;
  }
}

// ---------- Display helpers (shared by the page, the card, and the browser) ----------

const MONTHS = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function partsOf(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
  return { year, month, day, weekday };
}

/** "Friday, Dec. 18" */
export function drawDayLabel(key: string) {
  const { month, day, weekday } = partsOf(key);
  return `${DAYS[weekday]}, ${MONTHS[month - 1]} ${day}`;
}

/** "Dec. 18" */
export function shortDateLabel(key: string) {
  const { month, day } = partsOf(key);
  return `${MONTHS[month - 1]} ${day}`;
}

/** "Fri" */
export function weekdayShort(key: string) {
  return SHORT_DAYS[partsOf(key).weekday];
}

/** Today's date in Texas as YYYY-MM-DD. */
export function centralDateKey(now: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** "Tonight", "Tomorrow", or "Sat". */
export function drawWhen(key: string, now: Date) {
  const today = centralDateKey(now);
  if (key === today) return 'Tonight';
  if (key === nextScheduledDraw(today, [0, 1, 2, 3, 4, 5, 6])) return 'Tomorrow';
  return weekdayShort(key);
}

/** "$70M", "$1.35M", "$1.2B", "$25K". */
export function shortPrize(amount: number | null) {
  if (amount == null) return '';
  const trim = (value: number) => String(Math.round(value * 100) / 100);
  if (amount >= 1e9) return `$${trim(amount / 1e9)}B`;
  if (amount >= 1e6) return `$${trim(amount / 1e6)}M`;
  if (amount >= 1e3) return `$${trim(amount / 1e3)}K`;
  return `$${amount}`;
}

/** "$70 Million" → "$70 million" for running text. */
export function prizeWords(text: string | null) {
  return (text ?? '').replace(/\b(Million|Billion)\b/g, (word) => word.toLowerCase());
}

export function prizeLabelFor(game: LotteryGame) {
  if (game.prizeKind === 'top-prize') return 'Top prize';
  if (game.prizeLabel && /advertised/i.test(game.prizeLabel)) return 'Advertised jackpot';
  return 'Est. jackpot';
}

/**
 * The biggest rolling jackpot with a drawing today or later in Texas. Cash
 * Five's fixed top prize does not count. Ties go to the sooner drawing.
 */
export function biggestJackpot(snapshot: LotterySnapshot, now = new Date()): LotteryGame | null {
  const today = centralDateKey(now);
  const candidates = snapshot.games.filter(
    (game) => game.prizeKind === 'jackpot' && game.prizeAmount != null && game.prizeAmount > 0,
  );
  const upcoming = candidates.filter((game) => game.nextDraw && game.nextDraw >= today);
  const pool = upcoming.length ? upcoming : candidates;
  let best: LotteryGame | null = null;
  for (const game of pool) {
    if (
      !best ||
      (game.prizeAmount as number) > (best.prizeAmount as number) ||
      (game.prizeAmount === best.prizeAmount && (game.nextDraw ?? '') < (best.nextDraw ?? ''))
    ) {
      best = game;
    }
  }
  return best;
}

export function drawNumbersText(game: LotteryGame, draw: LotteryDraw) {
  const info = gameInfo(game.id);
  const parts = [draw.numbers.join('-')];
  if (info.bonusName && draw.bonus != null) parts.push(`${info.bonusName} ${draw.bonus}`);
  if (info.multiplierName && draw.multiplier != null) parts.push(`${info.multiplierName} ${draw.multiplier}x`);
  return parts.join(', ');
}

/** The two or three sentences at the top of /lottery. Built only from the snapshot. */
export function lotteryAnswer(snapshot: LotterySnapshot, now = new Date()) {
  const sentences: string[] = [];
  const top = biggestJackpot(snapshot, now);
  if (top?.nextDraw) {
    const others = snapshot.games
      .filter((game) => game !== top && game.prizeKind === 'jackpot' && game.prizeText)
      .map((game) => `${game.name} at ${prizeWords(game.prizeText)}`);
    sentences.push(
      `The biggest Texas Lottery jackpot is ${top.name} at an estimated ${prizeWords(top.prizeText)} for ${drawDayLabel(top.nextDraw)}` +
        (others.length ? `, ahead of ${joinAnd(others)}.` : '.'),
    );
  }
  const latest = snapshot.games
    .filter((game) => game.id === 'powerball' || game.id === 'mega-millions')
    .flatMap((game) => {
      const draw = game.draws[0];
      if (!draw) return [];
      const info = gameInfo(game.id);
      const bonus = info.bonusName && draw.bonus != null ? ` with ${info.bonusName} ${draw.bonus}` : '';
      const mult = info.multiplierName && draw.multiplier != null ? ` (${info.multiplierName} ${draw.multiplier}x)` : '';
      return [`the latest ${game.name} numbers, drawn ${shortDateLabel(draw.date)}, are ${draw.numbers.join('-')}${bonus}${mult}`];
    });
  if (latest.length) {
    const text = latest.join('; ');
    sentences.push(`${text.charAt(0).toUpperCase()}${text.slice(1)}.`);
  }
  sentences.push(`Drawings are at ${DRAW_TIME_TEXT}, and results are unofficial until the Texas Lottery verifies them.`);
  return sentences.join(' ');
}

function joinAnd(items: string[]) {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

export function lotteryFaqs(snapshot: LotterySnapshot, now = new Date()) {
  const numbers = snapshot.games
    .flatMap((game) => (game.draws[0] ? [`${game.name} (${drawDayLabel(game.draws[0].date)}): ${drawNumbersText(game, game.draws[0])}`] : []))
    .join('. ');
  const top = biggestJackpot(snapshot, now);
  const prizes = snapshot.games
    .filter((game) => game.prizeText && game !== top)
    .map((game) => `${game.name}: ${prizeWords(game.prizeText)} ${game.prizeKind === 'top-prize' ? 'top prize' : 'jackpot'}${game.nextDraw ? ` for ${drawDayLabel(game.nextDraw)}` : ''}`)
    .join('. ');
  return [
    {
      q: 'What are the latest Texas Lottery winning numbers?',
      a: numbers ? `${numbers}. Results are unofficial; check texaslottery.com before you claim.` : 'The Texas Lottery has not posted results yet.',
    },
    {
      q: 'What is the biggest Texas Lottery jackpot right now?',
      a: top
        ? `${top.name} at an estimated ${prizeWords(top.prizeText)}${top.nextDraw ? ` for ${drawDayLabel(top.nextDraw)}` : ''}.${prizes ? ` Also: ${prizes}.` : ''}`
        : prizes
          ? `${prizes}.`
          : 'The Texas Lottery has not posted the next jackpots yet.',
    },
    {
      q: 'When are Texas Lottery drawings?',
      a: `${LOTTERY_GAMES.map((game) => `${game.name}: ${game.scheduleText}`).join('. ')}. Each drawing is at ${DRAW_TIME_TEXT}. Players must be 18 or older.`,
    },
  ];
}

export type LotteryCard = {
  /** "$70M" */
  value: string;
  /** "Mega Millions · Fri" */
  detail: string;
  title: string;
};

/** The homepage "Now" card: the biggest jackpot with a drawing ahead. */
export function lotteryCard(snapshot: LotterySnapshot, now = new Date()): LotteryCard | null {
  const top = biggestJackpot(snapshot, now);
  if (!top || top.prizeAmount == null) return null;
  const day = top.nextDraw ? weekdayShort(top.nextDraw) : '';
  return {
    value: shortPrize(top.prizeAmount),
    detail: day ? `${top.name} · ${day}` : top.name,
    title: `Biggest Texas Lottery jackpot: ${top.name}, est. ${prizeWords(top.prizeText)}${top.nextDraw ? `, drawing ${drawDayLabel(top.nextDraw)} at ${DRAW_TIME_TEXT}` : ''}`,
  };
}

export type BallKind = 'main' | 'powerball' | 'megaball' | 'bonus';
export type BallView = { n: number; kind: BallKind };
export type DrawView = {
  date: string;
  dateText: string;
  balls: BallView[];
  /** "Power Play 2x" */
  multText: string;
  /** For screen readers: "1, 12, 15, 28, 67, Powerball 16, Power Play 2x" */
  aria: string;
};
export type GameView = {
  id: LotteryGameId;
  name: string;
  page: string;
  prizeLabel: string;
  prizeText: string;
  cashText: string;
  nextText: string;
  scheduleText: string;
  tabPrize: string;
  tabWhen: string;
  latest: DrawView | null;
  history: DrawView[];
};

function bonusKind(id: LotteryGameId): BallKind {
  if (id === 'powerball') return 'powerball';
  if (id === 'mega-millions') return 'megaball';
  return 'bonus';
}

export function drawView(game: LotteryGame, draw: LotteryDraw): DrawView {
  const info = gameInfo(game.id);
  const balls: BallView[] = draw.numbers.map((n) => ({ n, kind: 'main' }));
  if (info.bonusName && draw.bonus != null) balls.push({ n: draw.bonus, kind: bonusKind(game.id) });
  const multText = info.multiplierName && draw.multiplier != null ? `${info.multiplierName} ${draw.multiplier}x` : '';
  const aria = [
    draw.numbers.join(', '),
    info.bonusName && draw.bonus != null ? `${info.bonusName} ${draw.bonus}` : '',
    multText,
  ]
    .filter(Boolean)
    .join(', ');
  return { date: draw.date, dateText: drawDayLabel(draw.date), balls, multText, aria };
}

export function gameView(game: LotteryGame, historyLength = HISTORY_LENGTH - 1): GameView {
  const info = gameInfo(game.id);
  const latest = game.draws[0] ? drawView(game, game.draws[0]) : null;
  return {
    id: game.id,
    name: game.name,
    page: info.page,
    prizeLabel: prizeLabelFor(game),
    prizeText: game.prizeText ?? 'Not posted yet',
    cashText: game.cashValueText ? `Cash value ${game.cashValueText}` : '',
    nextText: game.nextDraw ? `${drawDayLabel(game.nextDraw)}, ${DRAW_TIME_TEXT}` : '',
    scheduleText: `${info.scheduleText}, ${DRAW_TIME_TEXT}`,
    tabPrize: game.prizeAmount != null ? shortPrize(game.prizeAmount) : '—',
    tabWhen: game.nextDraw ? weekdayShort(game.nextDraw) : '',
    latest,
    history: game.draws.slice(1, 1 + historyLength).map((draw) => drawView(game, draw)),
  };
}

/** "Dec. 18, 9:15 a.m. CT" */
export function checkedLabel(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  const period = get('dayPeriod').toLowerCase() === 'pm' ? 'p.m.' : 'a.m.';
  return `${MONTHS[Number(get('month')) - 1]} ${get('day')}, ${get('hour')}:${get('minute')} ${period} CT`;
}
