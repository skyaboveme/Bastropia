/**
 * End-of-story picks. Shared roads, topics, and entities come first, then the
 * same town. Recency breaks ties. Daily briefings lose to a topical news or
 * feature story. The story being read is never included.
 */

export type StoryRef = {
  id: string;
  title: string;
  description?: string;
  place: string;
  pubDate: Date;
  tags?: string[];
  thread?: string;
  relatedThreads?: string[];
  body?: string;
  image?: string;
  imageAlt?: string;
};

const GENERIC_THREADS = new Set(['feature', 'daily-briefing', 'this-day', 'week-in-review', 'small-towns']);

const ROAD_PREFIX: Record<string, string> = {
  sh: 'SH',
  sl: 'SL',
  loop: 'LOOP',
  fm: 'FM',
  us: 'US',
  hwy: 'SH',
  highway: 'SH',
  rr: 'RR',
  rm: 'RM',
  cr: 'CR',
};

const ENTITIES: { id: string; pattern: RegExp }[] = [
  { id: 'tceq', pattern: /\btceq\b|texas commission on environmental quality/i },
  { id: 'spacex', pattern: /\bspacex\b|\bstarlink\b/i },
  { id: 'boring', pattern: /\bboring company\b|\bthe boring\b/i },
  { id: 'bisd', pattern: /\bbisd\b|\bbastrop isd\b/i },
  { id: 'commissioners-court', pattern: /\bcommissioners court\b/i },
  { id: 'city-council', pattern: /\bcity council\b/i },
  { id: 'weather', pattern: /\bweather\b|\bfreeze\b|\bstorms?\b|\bnws\b/i },
  { id: 'txdot', pattern: /\btxdot\b/i },
  { id: 'ercot', pattern: /\bercot\b/i },
];

function tagSet(tags: string[] | undefined) {
  const set = new Set<string>();
  for (const tag of tags ?? []) {
    const key = tag.trim().toLowerCase();
    if (key) set.add(key);
  }
  return set;
}

function threadSet(story: StoryRef) {
  const set = new Set<string>();
  const own = (story.thread || '').trim().toLowerCase();
  if (own && !GENERIC_THREADS.has(own)) set.add(own);
  for (const item of story.relatedThreads ?? []) {
    const key = item.trim().toLowerCase();
    if (key && !GENERIC_THREADS.has(key)) set.add(key);
  }
  return set;
}

function storyText(story: StoryRef) {
  return [story.id, story.title, story.description, story.place, ...(story.tags ?? []), story.thread, ...(story.relatedThreads ?? []), story.body]
    .filter(Boolean)
    .join('\n');
}

function headlineText(story: StoryRef) {
  return [story.id, story.title, story.description, ...(story.tags ?? [])].filter(Boolean).join('\n');
}

export function extractRoads(text: string) {
  const roads = new Set<string>();
  const source = text.replace(/#/g, ' ');
  const named =
    /\b(?:state highway|highway|hwy|sh|loop|sl|fm|us|rr|rm|cr)\s*-?\s*(\d{1,4}[a-z]?)\b/gi;
  for (const match of source.matchAll(named)) {
    const raw = match[0].toLowerCase();
    const number = match[1].toUpperCase();
    let prefix = 'SH';
    if (/\b(?:fm)\b/.test(raw) || raw.startsWith('fm')) prefix = 'FM';
    else if (/\b(?:us)\b/.test(raw) || raw.startsWith('us')) prefix = 'US';
    else if (/\b(?:loop|sl)\b/.test(raw) || raw.startsWith('loop') || raw.startsWith('sl')) prefix = 'LOOP';
    else if (/\b(?:rr)\b/.test(raw) || raw.startsWith('rr')) prefix = 'RR';
    else if (/\b(?:rm)\b/.test(raw) || raw.startsWith('rm')) prefix = 'RM';
    else if (/\b(?:cr)\b/.test(raw) || raw.startsWith('cr')) prefix = 'CR';
    else prefix = ROAD_PREFIX.sh;
    roads.add(`${prefix} ${number}`);
  }
  const compact = /\b(sh|fm|us|sl|loop)[-_]?(\d{1,4}[a-z]?)\b/gi;
  for (const match of source.matchAll(compact)) {
    const key = match[1].toLowerCase();
    const prefix = key === 'sl' || key === 'loop' ? 'LOOP' : ROAD_PREFIX[key] || match[1].toUpperCase();
    roads.add(`${prefix} ${match[2].toUpperCase()}`);
  }
  return roads;
}

export function extractEntities(text: string) {
  const found = new Set<string>();
  for (const entity of ENTITIES) {
    if (entity.pattern.test(text)) found.add(entity.id);
  }
  return found;
}

function isBriefing(story: StoryRef) {
  const thread = (story.thread || '').trim().toLowerCase();
  return (
    story.id.startsWith('bastropia-daily-') ||
    story.id.startsWith('bastropia-week-in-review-') ||
    story.id.startsWith('this-day-in-bastrop-county-history-') ||
    thread === 'daily-briefing' ||
    thread === 'week-in-review' ||
    thread === 'this-day'
  );
}

/** Recurring desk series. Same-series neighbors beat a topical one-off. */
export function storySeries(story: Pick<StoryRef, 'id' | 'thread'>) {
  const thread = (story.thread || '').trim().toLowerCase();
  if (story.id.startsWith('bastropia-daily-') || thread === 'daily-briefing') return 'daily';
  if (story.id.startsWith('this-day-in-bastrop-county-history-') || thread === 'this-day') return 'this-day';
  if (story.id.startsWith('bastropia-week-in-review-') || thread === 'week-in-review') return 'week-in-review';
  return '';
}

function roadKeyword(story: StoryRef) {
  return /\b(overpass|widening|txdot|highway|traffic light|crash|road|roads)\b/i.test(`${story.id} ${story.title} ${story.description ?? ''}`);
}

function byRecency(a: StoryRef, b: StoryRef) {
  const byDate = b.pubDate.getTime() - a.pubDate.getTime();
  if (byDate) return byDate;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function overlapCount(a: Set<string>, b: Set<string>) {
  let shared = 0;
  for (const item of a) if (b.has(item)) shared += 1;
  return shared;
}

type Ranked = {
  story: StoryRef;
  score: number;
  topical: boolean;
};

function rankStory(current: StoryRef, story: StoryRef): Ranked {
  const currentText = storyText(current);
  const storyBlob = storyText(story);
  const currentRoads = extractRoads(currentText);
  const storyRoads = extractRoads(storyBlob);
  const headlineRoads = extractRoads(headlineText(story));
  const currentHeadlineRoads = extractRoads(headlineText(current));
  const sharedRoads = overlapCount(currentRoads, storyRoads);
  const sharedHeadlineRoads = overlapCount(currentHeadlineRoads.size ? currentHeadlineRoads : currentRoads, headlineRoads);
  const currentEntities = extractEntities(currentText);
  const storyEntities = extractEntities(storyBlob);
  const sharedEntities = overlapCount(currentEntities, storyEntities);
  const sharedThreads = overlapCount(threadSet(current), threadSet(story));
  const sharedTags = overlapCount(tagSet(current.tags), tagSet(story.tags));
  const samePlace = current.place.trim().length > 0 && story.place.trim().toLowerCase() === current.place.trim().toLowerCase();
  const roadStory = storyRoads.size > 0;
  const currentHasRoads = currentRoads.size > 0;
  const currentSeries = storySeries(current);
  const sameSeries = Boolean(currentSeries) && currentSeries === storySeries(story);

  let score = 0;
  score += sharedHeadlineRoads * 22;
  score += Math.min(sharedRoads, 2) * 4;
  if (currentHasRoads && headlineRoads.size > 0) score += 12;
  else if (currentHasRoads && roadStory) score += 3;
  if (currentHasRoads && /\b(overpass|widening|txdot|highway|traffic light|crash)\b/i.test(headlineText(story))) score += 10;
  score += sharedThreads * 7;
  score += sharedTags * 5;
  score += sharedEntities * 4;
  if (samePlace) score += 2;
  if (sameSeries) score += 48;

  const topical = sameSeries || sharedRoads > 0 || sharedHeadlineRoads > 0 || sharedThreads > 0 || sharedTags > 0 || sharedEntities > 0 || (currentHasRoads && roadStory);
  if (isBriefing(story) && topical && !sameSeries) score -= 10;
  if (isBriefing(story) && !topical) score -= 3;

  return { story, score, topical };
}

export function relatedStories<T extends StoryRef>(currentId: string, stories: T[], limit = 4): T[] {
  const pool = stories.filter((story) => story.id !== currentId);
  const current = stories.find((story) => story.id === currentId);
  if (!current) return [...pool].sort(byRecency).slice(0, limit);

  const ranked = pool
    .map((story) => rankStory(current, story))
    .filter((item) => item.score > 0)
    .sort((a, b) => {
      const currentSeries = storySeries(current);
      if (currentSeries) {
        const seriesA = Number(storySeries(a.story) === currentSeries);
        const seriesB = Number(storySeries(b.story) === currentSeries);
        if (seriesA !== seriesB) return seriesB - seriesA;
      }
      const currentHasHeadlineRoads = extractRoads(headlineText(current)).size > 0;
      if (currentHasHeadlineRoads) {
        const roadA = Number(roadKeyword(a.story));
        const roadB = Number(roadKeyword(b.story));
        if (roadA !== roadB) return roadB - roadA;
      }
      return b.score - a.score || byRecency(a.story, b.story);
    });

  const currentSeries = storySeries(current);
  const seriesNeighbors = ranked.filter((item) => currentSeries && storySeries(item.story) === currentSeries);
  const topical = ranked.filter((item) => item.topical && !isBriefing(item.story));
  const topicalBriefings = ranked.filter((item) => item.topical && isBriefing(item.story));
  const restRanked = ranked.filter((item) => !item.topical);

  const picked: T[] = [];
  const seen = new Set<string>();
  const take = (items: Ranked[]) => {
    for (const item of items) {
      if (picked.length >= limit) return;
      if (seen.has(item.story.id)) continue;
      seen.add(item.story.id);
      picked.push(item.story as T);
    }
  };

  take(seriesNeighbors);
  if (picked.length < limit) take(topical);
  if (picked.length < limit) take(topicalBriefings);
  if (picked.length < limit) take(restRanked);
  if (picked.length >= limit) return picked;

  const rest = pool.filter((story) => !seen.has(story.id)).sort((a, b) => {
    const brief = Number(isBriefing(a)) - Number(isBriefing(b));
    if (brief) return brief;
    return byRecency(a, b);
  });
  return [...picked, ...rest].slice(0, limit);
}
