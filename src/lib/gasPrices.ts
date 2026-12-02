/**
 * Parse a weekday GasBuddy snapshot.
 *
 * The file in src/data/gas-prices is the source. This module does not fetch
 * GasBuddy and does not fill in a price the file does not list. The Lowest
 * gas card is the lowest regular price that is not marked cash. A cash price
 * stays on the page, labeled cash, and is not the card. If every priced line
 * is cash, the card is that cash price and the detail starts with Cash.
 * The "Suggested now-card" line is not the source.
 */

export type GasStation = {
  /** Station text before the price, as written. */
  clause: string;
  /** Text before the first comma. "Chevron", "H-E-B", "Carter's Fuel". */
  name: string;
  /** City section, or the community at the end of a rural line. */
  place: string;
  /** Price words from the file. Empty when the line has none. */
  priceText: string;
  /** Regular unleaded, when the line lists one. */
  regular: number | null;
  /** Regular price as written, including the dollar sign. */
  regularText: string | null;
  /** True only when the regular price itself is marked cash. */
  cash: boolean;
  /** Other grades after the regular price, as written. */
  otherGrades: string;
  /** Reported time words. A source URL is not part of this. */
  reported: string;
  /** Parenthetical note from the file, without the parentheses. */
  note: string;
  href: string;
  /** Sentence-case status when the line has no regular price. */
  missingText: string;
};

export type GasGroup = {
  title: string;
  href: string;
  stations: GasStation[];
};

export type GasContext = {
  label: string;
  price: string;
  href: string;
};

export type GasCard = {
  href: '/gas';
  value: string;
  label: 'Lowest gas';
  detail: string;
  title: string;
};

export type GasSnapshot = {
  date: string;
  checkedAt: string;
  groups: GasGroup[];
  context: GasContext[];
  lowest: GasStation | null;
  lowestUnmarked: GasStation | null;
  card: GasCard | null;
};

const communities = [
  'Cedar Creek',
  'Camp Swift',
  'Red Rock',
  'Smithville',
  'Wyldwood',
  'Bastrop',
  'Elgin',
  'Rosanky',
  'McDade',
  'Rockne',
  'Paige',
].sort((left, right) => right.length - left.length);

function placeFrom(clause: string, groupTitle: string) {
  if (!groupTitle.startsWith('Rural')) return groupTitle;
  return communities.find((place) => clause.endsWith(place)) ?? '';
}

function readRegular(priceText: string): { amount: number; text: string; cash: boolean } | null {
  const trimmed = priceText.trim();
  const graded = trimmed.match(/^regular\s+(\$\d+\.\d{2})(?:\s+cash)?\b/i);
  if (graded) {
    return {
      amount: Number(graded[1].slice(1)),
      text: graded[1],
      cash: /\bcash\b/i.test(graded[0]),
    };
  }
  if (/\b(midgrade|premium|diesel)\b/i.test(trimmed)) return null;
  const bare = trimmed.match(/^(\$\d+\.\d{2})(?:\s+cash)?$/i);
  if (!bare) return null;
  return {
    amount: Number(bare[1].slice(1)),
    text: bare[1],
    cash: /\bcash\b/i.test(trimmed),
  };
}

function otherGrades(priceText: string) {
  const rest = priceText.replace(/^regular\s+\$\d+\.\d{2}(?:\s+cash)?(?:,\s*)?/i, '').trim();
  if (!rest || rest === priceText.trim()) return '';
  return rest;
}

function missingPhrase(priceText: string) {
  const cleaned = priceText.trim();
  if (!cleaned) return 'No current price listed';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function parseReported(parts: string[]) {
  let reported = '';
  let note = '';
  let href = '';
  for (const part of parts) {
    if (/^https?:\/\//.test(part)) {
      href = part;
      continue;
    }
    let body = part;
    const urlTail = body.match(/^(.*?)(?:\s+)(https?:\/\/\S+)$/);
    if (urlTail) {
      href = urlTail[2];
      body = urlTail[1].trim();
    }
    const paren = body.match(/^(.*?)(?:\s+)\(([^)]*)\)$/);
    if (paren) {
      note = paren[2].trim();
      body = paren[1].trim();
    }
    if (body) reported = body;
  }
  return { reported, note, href };
}

function parseStation(bullet: string, groupTitle: string): GasStation {
  const parts = bullet.split(' — ').map((part) => part.trim());
  const clause = parts[0] ?? '';
  const priceText = parts[1] ?? '';
  const timing = parseReported(parts.slice(2));
  const regular = readRegular(priceText);
  return {
    clause,
    name: clause.split(',')[0]?.trim() || clause,
    place: placeFrom(clause, groupTitle),
    priceText,
    regular: regular?.amount ?? null,
    regularText: regular?.text ?? null,
    cash: regular?.cash ?? false,
    otherGrades: regular ? otherGrades(priceText) : '',
    reported: timing.reported,
    note: timing.note,
    href: timing.href,
    missingText: regular ? '' : missingPhrase(priceText),
  };
}

type Section = { title: string; href: string; body: string };

function sections(markdown: string): Section[] {
  const marks = [...markdown.matchAll(/^## (.+)$/gm)];
  return marks.map((mark, index) => {
    const start = (mark.index ?? 0) + mark[0].length;
    const end = marks[index + 1]?.index ?? markdown.length;
    const heading = mark[1].trim();
    const linked = heading.match(/^(.*?)(?:\s+\((https?:\/\/[^)]+)\))?$/);
    return {
      title: (linked?.[1] ?? heading).trim(),
      href: linked?.[2] ?? '',
      body: markdown.slice(start, end).trim(),
    };
  });
}

function isStationSection(title: string) {
  return title !== 'Context' && !title.startsWith('Metric') && !title.startsWith('Page notes');
}

function bullets(body: string) {
  return body
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('- '))
    .map((line) => line.slice(2).trim());
}

function lowestOf(stations: GasStation[], unmarkedOnly: boolean) {
  let best: GasStation | null = null;
  for (const station of stations) {
    if (station.regular === null) continue;
    if (unmarkedOnly && station.cash) continue;
    if (!best || station.regular < best.regular) best = station;
  }
  return best;
}

function cardFor(station: GasStation | null, checkedAt: string): GasCard | null {
  if (!station?.regularText) return null;
  const who = station.place ? `${station.name}, ${station.place}` : station.name;
  const detail = station.cash ? `Cash · ${who}` : who;
  const reported = station.reported ? `Reported ${station.reported}. ` : '';
  const checked = checkedAt ? `Checked ${checkedAt}. ` : '';
  return {
    href: '/gas',
    value: station.regularText,
    label: 'Lowest gas',
    detail,
    title: `${detail}. ${station.clause}. ${reported}${checked}GasBuddy snapshot.`.replace(/\s+/g, ' ').trim(),
  };
}

export function parseGasSnapshot(markdown: string, date: string): GasSnapshot {
  const pulled = /^Pulled (.+?) from GasBuddy/m.exec(markdown);
  const checkedAt = pulled?.[1].replace(/\s+/g, ' ').trim() ?? '';
  const parsed = sections(markdown);
  const groups: GasGroup[] = parsed.filter((section) => isStationSection(section.title)).map((section) => ({
    title: section.title,
    href: section.href,
    stations: bullets(section.body).map((bullet) => parseStation(bullet, section.title)),
  }));
  const contextSection = parsed.find((section) => section.title === 'Context');
  const context: GasContext[] = [];
  for (const bullet of bullets(contextSection?.body ?? '')) {
    const match = bullet.match(/^(AAA [^:]+):\s*(\$\d+\.\d{2})(?:\s+\((https?:\/\/[^)]+)\))?/);
    if (!match) continue;
    context.push({ label: match[1], price: match[2], href: match[3] ?? '' });
  }
  const stations = groups.flatMap((group) => group.stations);
  const lowest = lowestOf(stations, false);
  const lowestUnmarked = lowestOf(stations, true);
  return {
    date,
    checkedAt,
    groups,
    context,
    lowest,
    lowestUnmarked,
    card: cardFor(lowestUnmarked ?? lowest, checkedAt),
  };
}

/** The station the Lowest gas card was built from. */
export function gasCardStation(snapshot: Pick<GasSnapshot, 'card' | 'lowest' | 'lowestUnmarked'>): GasStation | null {
  if (snapshot.lowestUnmarked && snapshot.card?.value === snapshot.lowestUnmarked.regularText) return snapshot.lowestUnmarked;
  return snapshot.lowest;
}
