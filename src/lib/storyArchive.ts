/**
 * Build-time index of desk stories. Each story is one type, taken from its
 * tags, topic thread, headline, and description. The first matching rule wins,
 * so a more specific subject (a daily, a school board vote, a data center)
 * is not also counted as a generic meeting or weekend item.
 */
import { addDays, eventKey } from './time.ts';
import { topicLabel, topicSlug } from './newsThreads.ts';

export type ArchiveStoryInput = {
  id: string;
  title: string;
  description: string;
  place: string;
  pubDate: Date;
  tags?: string[];
  thread?: string;
  threadTitle?: string;
};

export const STORY_TYPES = [
  { id: 'daily', label: 'Daily briefing' },
  { id: 'history', label: 'History' },
  { id: 'sports', label: 'Sports' },
  { id: 'schools', label: 'Schools' },
  { id: 'elections', label: 'Elections' },
  { id: 'weather', label: 'Weather' },
  { id: 'data-centers', label: 'Data centers & energy' },
  { id: 'water', label: 'Water & groundwater' },
  { id: 'crime', label: 'Crime & courts' },
  { id: 'safety', label: 'Public safety & emergency management' },
  { id: 'health', label: 'Health' },
  { id: 'religion', label: 'Religion & faith' },
  { id: 'science', label: 'Science & research' },
  { id: 'taxes', label: 'Taxes & finance' },
  { id: 'roads', label: 'Roads & transit' },
  { id: 'business', label: 'Business openings & closings' },
  { id: 'government', label: 'Government & public meetings' },
  { id: 'community', label: 'Community & nonprofits' },
  { id: 'economy', label: 'Economy & growth' },
  { id: 'events', label: 'Events & things to do' },
  { id: 'desk', label: 'County desk' },
] as const;

export type StoryTypeId = (typeof STORY_TYPES)[number]['id'];

const TYPE_LABEL = new Map(STORY_TYPES.map((item) => [item.id, item.label]));

export function storyTypeLabel(id: StoryTypeId) {
  return TYPE_LABEL.get(id) ?? 'County desk';
}

type RuleContext = {
  story: ArchiveStoryInput;
  tags: Set<string>;
  title: string;
  description: string;
  thread: string;
};

function contextOf(story: ArchiveStoryInput): RuleContext {
  return {
    story,
    tags: new Set((story.tags ?? []).map((tag) => tag.trim().toLowerCase()).filter(Boolean)),
    title: story.title.toLowerCase(),
    description: story.description.toLowerCase(),
    thread: (story.thread ?? '').trim().toLowerCase(),
  };
}

function tagged(ctx: RuleContext, ...names: string[]) {
  return names.some((name) => ctx.tags.has(name));
}

function titleHas(ctx: RuleContext, pattern: RegExp) {
  return pattern.test(ctx.title);
}

function textHas(ctx: RuleContext, pattern: RegExp) {
  return pattern.test(`${ctx.title}\n${ctx.description}`);
}

/** Roundups that list the weekend, a holiday week, or a Friday night. */
export function isWeekendGuide(story: { title: string }) {
  return /\b(weekend guide|things to do|this weekend|holiday week|friday night|this week:|thanksgiving week)\b/i.test(story.title);
}

const TYPE_RULES: { id: StoryTypeId; when: (ctx: RuleContext) => boolean }[] = [
  {
    id: 'daily',
    when: (ctx) => ctx.story.id.startsWith('bastropia-daily-') || titleHas(ctx, /\bbastropia daily\b/),
  },
  {
    id: 'history',
    when: (ctx) =>
      ctx.thread === 'this-day' ||
      titleHas(ctx, /\bthis (day|week) in bastrop county history\b/) ||
      tagged(ctx, 'texas-revolution', 'republic-of-texas', 'this-day') ||
      (tagged(ctx, 'history') && titleHas(ctx, /\bhistory\b/) && !tagged(ctx, 'events', 'dining', 'business')),
  },
  {
    id: 'sports',
    when: (ctx) => tagged(ctx, 'sports', 'football') || titleHas(ctx, /\bbastrop bears\b|\bfootball\b|\bplayoff\b|\bqb\b|\bplayer of the week\b/),
  },
  {
    id: 'schools',
    when: (ctx) =>
      tagged(ctx, 'school-board', 'elgin-isd', 'school-taxes') ||
      (tagged(ctx, 'bastrop-isd') && titleHas(ctx, /\bisd\b|\bschool\b/)) ||
      titleHas(ctx, /\bisd\b|\bschool board\b|\bsuperintendent\b|\bsubstitute teacher\b/),
  },
  {
    id: 'elections',
    when: (ctx) =>
      titleHas(ctx, /\belection day\b|\bprecinct\b|\bcounty judge\b|\bmixed-drink\b|\balcohol sales\b|\belection results\b/),
  },
  {
    id: 'weather',
    when: (ctx) => {
      if (isWeekendGuide(ctx.story)) return false;
      if (tagged(ctx, 'prescribed-burn', 'wildfire', 'emergency-management', 'hazard-mitigation')) return false;
      const signal = tagged(ctx, 'weather', 'forecast', 'freeze', 'storms', 'cold-front') || ctx.thread === 'weather-and-hazards';
      return signal && titleHas(ctx, /\b(forecast|freeze|freezing|fog|storms?|weather|cold night|sunny|warm week|warm weekend|blustery|gusty|cold front)\b/);
    },
  },
  {
    id: 'data-centers',
    when: (ctx) =>
      tagged(ctx, 'data-centers', 'edgeconnex') ||
      titleHas(ctx, /\b(data centers?|gas plant|solar[- ]cell|power line|bluebonnet)\b/),
  },
  {
    id: 'water',
    when: (ctx) => {
      if (titleHas(ctx, /\b(agenda|city council|commissioners court)\b/)) return false;
      return (
        tagged(ctx, 'groundwater', 'lost-pines-gcd', 'simsboro') ||
        titleHas(ctx, /\b(groundwater|aquifer|streambank|river bank|water study)\b/) ||
        (tagged(ctx, 'water') && titleHas(ctx, /\bwater\b/))
      );
    },
  },
  {
    id: 'crime',
    when: (ctx) => tagged(ctx, 'crime') || titleHas(ctx, /\b(stabbed|stabbing|shot and killed|killed on|deputies ask)\b/),
  },
  {
    id: 'safety',
    when: (ctx) => {
      const meeting = titleHas(ctx, /\b(library board|city council|commissioners court)\b/);
      if (meeting && !titleHas(ctx, /\b(burn ban|hazard|ambulance)\b/)) return false;
      return (
        tagged(ctx, 'public-safety', 'emergency-management', 'wildfire', 'hazard-mitigation', 'prescribed-burn') ||
        titleHas(ctx, /\b(burn ban|emergency managers?|hazard mitigation|warn central texas|ambulance|911)\b/)
      );
    },
  },
  {
    id: 'health',
    when: (ctx) =>
      tagged(ctx, 'health', 'blood-drive') ||
      titleHas(ctx, /\b(blood drive|women's health|womens health|snap|medicaid|benefits navigation|rabies)\b/),
  },
  {
    id: 'religion',
    when: (ctx) => tagged(ctx, 'religion', 'faith') || titleHas(ctx, /\bfaith map\b|\bcatholics\b|\bsouthern baptists\b/),
  },
  {
    id: 'science',
    when: (ctx) => ctx.thread === 'science-and-research' || titleHas(ctx, /\b(keeling|chimpanzee|chimp haven)\b/),
  },
  {
    id: 'taxes',
    when: (ctx) =>
      tagged(ctx, 'taxes', 'tax-levy', 'tax-rate', 'budget') ||
      titleHas(ctx, /\b(property tax|tax roll|tax levy|tax bills|tax rate)\b/),
  },
  {
    id: 'roads',
    when: (ctx) => {
      if (isWeekendGuide(ctx.story)) return false;
      return (
        tagged(ctx, 'roads', 'txdot', 'transit', 'carts', '290-toll') ||
        titleHas(ctx, /\b(traffic signal|park-and-ride|toll extension|tolls are|bridge)\b/)
      );
    },
  },
  {
    id: 'business',
    when: (ctx) => {
      if (isWeekendGuide(ctx.story) || titleHas(ctx, /\bbridge\b/)) return false;
      return (
        tagged(ctx, 'just-opened', 'new-business', 'reopening') ||
        titleHas(ctx, /\b(reopen\w*|opens a|is open|files for|files a|under construction|ribbon cutting|just opened|is closed|on the way|is building|grand opening|opening|points to a)\b/)
      );
    },
  },
  {
    id: 'government',
    when: (ctx) =>
      tagged(ctx, 'commissioners-court', 'city-government', 'elgin-city-council', 'meetings', 'government', 'county-government') ||
      titleHas(ctx, /\b(commissioners court|city council|library board|agenda|courthouse|council|annex)\b/),
  },
  {
    id: 'community',
    when: (ctx) =>
      tagged(ctx, 'nonprofits', 'nonprofit') ||
      titleHas(ctx, /\b(nonprofit|thrift|empty bowl|kitty bingo|food pantry|operation turkey|wreaths across america|veterans of the year|free roof|community cats|care-a-van|hotrods)\b/),
  },
  {
    id: 'economy',
    when: (ctx) =>
      tagged(ctx, 'economy', 'growth', 'development', 'housing', 'real-estate', 'population', 'census', 'jobs', 'economic-development', 'business', 'small-business') ||
      titleHas(ctx, /\b(median home|population|investment|retail phase|business park|jobs|employ|factory|\$\d[\d,.]* million)\b/),
  },
  {
    id: 'events',
    when: (ctx) =>
      tagged(ctx, 'events', 'things-to-do', 'weekend', 'holidays', 'holiday', 'festival', 'concerts', 'this-weekend', 'parade', 'dining') ||
      ctx.thread === 'community-events' ||
      isWeekendGuide(ctx.story) ||
      titleHas(ctx, /\b(weekend|things to do|holiday|festival|concert|parade|tour|friday night|christmas|thanksgiving|tree lighting|market day|yuletide|happy hour|eats beat|boo bash|halloween|tree farm|black friday|live music|how a listing)\b/) ||
      textHas(ctx, /\b(things to do|weekend guide|festival|concert)\b/),
  },
];

export function classifyStoryType(story: ArchiveStoryInput): StoryTypeId {
  const ctx = contextOf(story);
  return TYPE_RULES.find((rule) => rule.when(ctx))?.id ?? 'desk';
}

/** Monday of the story's Central-time publish week, as YYYY-MM-DD. */
export function weekStartKey(date: Date) {
  const key = eventKey(date);
  const [year, month, day] = key.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const delta = weekday === 0 ? -6 : 1 - weekday;
  return addDays(key, delta);
}

function weekKeysBetween(start: string, end: string) {
  const keys: string[] = [];
  let cursor = start;
  while (cursor <= end) {
    keys.push(cursor);
    cursor = addDays(cursor, 7);
  }
  return keys;
}

const weekLabelFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
const weekLabelYearFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
const weekLongFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' });

function formatKey(key: string, format: Intl.DateTimeFormat) {
  const [year, month, day] = key.split('-').map(Number);
  return format.format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export type ClassifiedStory = ArchiveStoryInput & {
  typeId: StoryTypeId;
  typeLabel: string;
};

export type TypeBar = { id: StoryTypeId; label: string; count: number };

export type WeekBar = { key: string; label: string; longLabel: string; count: number };

export type ThreadStory = {
  id: string;
  title: string;
  place: string;
  pubDate: Date;
  typeId: StoryTypeId;
  typeLabel: string;
};

export type StoryThreadCard = {
  id: string;
  title: string;
  href?: string;
  count: number;
  earliest: Date;
  latest: Date;
  stories: ThreadStory[];
};

export type MonthStory = ThreadStory & { search: string };

export type ArchiveMonth = {
  key: string;
  label: string;
  stories: MonthStory[];
};

export type StoryArchive = {
  total: number;
  earliest?: Date;
  latest?: Date;
  typeCount: number;
  threadCount: number;
  types: TypeBar[];
  weeks: WeekBar[];
  threads: StoryThreadCard[];
  months: ArchiveMonth[];
};

function byNewest(a: { pubDate: Date; id: string }, b: { pubDate: Date; id: string }) {
  const delta = b.pubDate.getTime() - a.pubDate.getTime();
  if (delta) return delta;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function byOldest(a: { pubDate: Date; id: string }, b: { pubDate: Date; id: string }) {
  return byNewest(b, a);
}

function classifyAll(stories: ArchiveStoryInput[]): ClassifiedStory[] {
  return stories.map((story) => {
    const typeId = classifyStoryType(story);
    return { ...story, typeId, typeLabel: storyTypeLabel(typeId) };
  });
}

type ThreadRule = {
  id: string;
  title: string;
  /** Real /news/topic slug, linked only when this card is that whole topic. */
  slug?: string;
  test: (story: ClassifiedStory) => boolean;
};

const THREAD_RULES: ThreadRule[] = [
  {
    id: 'bastrop-bears',
    title: 'Bastrop Bears football',
    test: (story) => story.typeId === 'sports' && /\b(bears|qb|nielsen|huntsville)\b/i.test(story.title),
  },
  {
    id: 'data-centers-energy',
    title: 'Data centers & Cedar Creek gas plant',
    test: (story) => story.typeId === 'data-centers',
  },
  {
    id: 'whataburger-bastrop',
    title: 'Bastrop Whataburger',
    slug: 'whataburger-bastrop',
    test: (story) => topicSlug(story.thread) === 'whataburger-bastrop' || /\bwhataburger\b/i.test(story.title),
  },
  {
    id: 'business-openings',
    title: 'Business openings & closings',
    test: (story) => story.typeId === 'business',
  },
  {
    id: 'commissioners-court',
    title: 'Commissioners Court',
    test: (story) => /\bcommissioners court\b/i.test(`${story.title} ${story.thread ?? ''} ${story.threadTitle ?? ''}`),
  },
  {
    id: 'school-boards',
    title: 'School boards',
    slug: 'school-board',
    test: (story) => story.typeId === 'schools',
  },
  {
    id: 'elections',
    title: 'Elections',
    test: (story) => story.typeId === 'elections',
  },
  {
    id: 'history',
    title: 'History',
    slug: 'this-day',
    test: (story) => story.typeId === 'history',
  },
  {
    id: 'road-projects',
    title: 'Road projects',
    slug: 'roads-and-utilities',
    test: (story) => story.typeId === 'roads',
  },
  {
    id: 'emergency-management',
    title: 'Burn bans & emergency management',
    test: (story) => story.typeId === 'safety',
  },
  {
    id: 'weather',
    title: 'Weather',
    slug: 'weather-and-hazards',
    test: (story) => story.typeId === 'weather',
  },
  {
    id: 'water',
    title: 'Water & groundwater',
    test: (story) => story.typeId === 'water',
  },
  {
    id: 'weekend-guides',
    title: 'Weekend guides',
    test: (story) => story.typeId === 'events' && isWeekendGuide(story),
  },
  {
    id: 'taxes',
    title: 'Taxes & finance',
    test: (story) => story.typeId === 'taxes',
  },
  {
    id: 'economy',
    title: 'Economy & growth',
    slug: 'growth-and-development',
    test: (story) => story.typeId === 'economy',
  },
  {
    id: 'health',
    title: 'Health',
    test: (story) => story.typeId === 'health',
  },
  {
    id: 'religion',
    title: 'Religion & faith',
    test: (story) => story.typeId === 'religion',
  },
  {
    id: 'community',
    title: 'Community & nonprofits',
    test: (story) => story.typeId === 'community',
  },
  {
    id: 'public-meetings',
    title: 'City councils and public meetings',
    test: (story) => story.typeId === 'government',
  },
  {
    id: 'sports',
    title: 'Sports',
    test: (story) => story.typeId === 'sports',
  },
];

function toThreadStory(story: ClassifiedStory): ThreadStory {
  return {
    id: story.id,
    title: story.title,
    place: story.place,
    pubDate: story.pubDate,
    typeId: story.typeId,
    typeLabel: story.typeLabel,
  };
}

function topicHref(slug: string | undefined, card: ClassifiedStory[], all: ClassifiedStory[]) {
  const key = topicSlug(slug);
  if (!key) return undefined;
  const filed = all.filter((story) => topicSlug(story.thread) === key);
  if (!filed.length || filed.length !== card.length) return undefined;
  const ids = new Set(card.map((story) => story.id));
  if (!filed.every((story) => ids.has(story.id))) return undefined;
  return `/news/topic/${key}`;
}

function threadCard(id: string, title: string, stories: ClassifiedStory[], href?: string): StoryThreadCard | null {
  if (stories.length < 2) return null;
  const ordered = stories.slice().sort(byOldest);
  return {
    id,
    title,
    href,
    count: ordered.length,
    earliest: ordered[0].pubDate,
    latest: ordered[ordered.length - 1].pubDate,
    stories: ordered.map(toThreadStory),
  };
}

export function storyThreads(stories: ClassifiedStory[]): StoryThreadCard[] {
  const pool = stories.filter((story) => story.typeId !== 'daily');
  const assigned = new Set<string>();
  const cards: StoryThreadCard[] = [];
  for (const rule of THREAD_RULES) {
    const matched = pool.filter((story) => !assigned.has(story.id) && rule.test(story));
    const card = threadCard(rule.id, rule.title, matched, topicHref(rule.slug, matched, stories));
    if (!card) continue;
    cards.push(card);
    for (const story of matched) assigned.add(story.id);
  }

  const leftover = new Map<string, ClassifiedStory[]>();
  for (const story of pool) {
    if (assigned.has(story.id)) continue;
    const slug = topicSlug(story.thread);
    if (!slug) continue;
    const group = leftover.get(slug) ?? [];
    group.push(story);
    leftover.set(slug, group);
  }
  for (const [slug, group] of leftover) {
    const titled = group.find((story) => story.threadTitle?.trim());
    const card = threadCard(slug, titled?.threadTitle?.trim() || topicLabel(slug), group, topicHref(slug, group, stories));
    if (card) cards.push(card);
  }

  return cards.sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
}

function searchText(story: ClassifiedStory) {
  return [story.title, story.description, story.place, story.typeLabel].join(' ').toLowerCase().replace(/\s+/g, ' ').trim();
}

const monthLabelFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' });

export function buildStoryArchive(input: ArchiveStoryInput[]): StoryArchive {
  const stories = classifyAll(input);
  const total = stories.length;
  const dated = stories.slice().sort(byOldest);
  const earliest = dated[0]?.pubDate;
  const latest = dated[dated.length - 1]?.pubDate;

  const typeCounts = new Map<StoryTypeId, number>();
  for (const story of stories) typeCounts.set(story.typeId, (typeCounts.get(story.typeId) ?? 0) + 1);
  const types: TypeBar[] = [...typeCounts.entries()]
    .map(([id, count]) => ({ id, label: storyTypeLabel(id), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const weekCounts = new Map<string, number>();
  for (const story of stories) {
    const key = weekStartKey(story.pubDate);
    weekCounts.set(key, (weekCounts.get(key) ?? 0) + 1);
  }
  const weekKeys = [...weekCounts.keys()].sort();
  const span = weekKeys.length ? weekKeysBetween(weekKeys[0], weekKeys[weekKeys.length - 1]) : [];
  const years = new Set(span.map((key) => key.slice(0, 4)));
  const withYear = years.size > 1;
  const weeks: WeekBar[] = span.map((key) => ({
    key,
    label: formatKey(key, withYear ? weekLabelYearFormat : weekLabelFormat),
    longLabel: `Week of ${formatKey(key, weekLongFormat)}`,
    count: weekCounts.get(key) ?? 0,
  }));

  const threads = storyThreads(stories);

  const monthGroups = new Map<string, ClassifiedStory[]>();
  for (const story of stories) {
    const key = eventKey(story.pubDate).slice(0, 7);
    const group = monthGroups.get(key) ?? [];
    group.push(story);
    monthGroups.set(key, group);
  }
  const months: ArchiveMonth[] = [...monthGroups.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([key, group]) => {
      const [year, month] = key.split('-').map(Number);
      return {
        key,
        label: monthLabelFormat.format(new Date(Date.UTC(year, month - 1, 1, 12))),
        stories: group.slice().sort(byNewest).map((story) => ({ ...toThreadStory(story), search: searchText(story) })),
      };
    });

  return {
    total,
    earliest,
    latest,
    typeCount: types.length,
    threadCount: threads.length,
    types,
    weeks,
    threads,
    months,
  };
}
