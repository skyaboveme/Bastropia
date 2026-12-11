/** Topic slug for the daily history series. The visible name is the story's threadTitle. */
export const THIS_DAY_THREAD = 'this-day';
export const THIS_DAY_THREAD_TITLE = 'This Day in Bastrop County';

type DayStory = {
  id: string;
  data: {
    thread?: string | null;
    pubDate: Date;
    title: string;
    image?: string;
    imageAlt?: string;
    stats?: { value: string }[];
    answer?: string;
  };
};

const dated = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.?\s+\d{1,2},\s+\d{4}\b/;

export function isThisDayStory(story: { data: { thread?: string | null } }) {
  return (story.data.thread || '').trim().toLowerCase() === THIS_DAY_THREAD;
}

/**
 * The historical date on the card. The series has no separate date field, so
 * this uses the first frontmatter stat that already names a month, day, and year.
 * If no stat matches, it uses the same kind of date in the answer.
 */
export function thisDayWhen(story: { data: { stats?: { value: string }[]; answer?: string } }) {
  for (const stat of story.data.stats ?? []) {
    const match = stat.value.match(dated);
    if (match) return match[0];
  }
  return story.data.answer?.match(dated)?.[0] ?? '';
}

export function thisDayImage(id: string, hero: string | undefined, cardIds: ReadonlySet<string>) {
  if (cardIds.has(id)) return `/images/this-day/${id}-card.jpg`;
  return hero?.trim() || '';
}

export const THIS_DAY_ZONE = 'America/Chicago';

const chicagoParts = new Intl.DateTimeFormat('en-US', {
  timeZone: THIS_DAY_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Calendar day in Bastrop, `YYYY-MM-DD`, not the UTC day of a build machine. */
export function chicagoDay(date: Date) {
  const parts = chicagoParts.formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

export function thisDayStories<T extends DayStory>(stories: T[]) {
  return stories.filter(isThisDayStory).sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime());
}

export type ThisDayCard = {
  id: string;
  title: string;
  href: string;
  when: string;
  image: string;
  alt: string;
  /** Publish day in America/Chicago. The card never uses a day after this. */
  day: string;
};

export function thisDayCard<T extends DayStory>(story: T, cardIds: ReadonlySet<string>): ThisDayCard {
  return {
    id: story.id,
    title: story.data.title,
    href: `/news/${story.id}`,
    when: thisDayWhen(story),
    image: thisDayImage(story.id, story.data.image, cardIds),
    alt: story.data.imageAlt?.trim() || story.data.title,
    day: chicagoDay(story.data.pubDate),
  };
}

/**
 * The story for `now` in Bastrop. An exact Chicago day wins. Otherwise the
 * newest story dated on or before that day. A story dated tomorrow stays off
 * the card even when its file is already in the build.
 */
export function pickThisDayCard<T extends { day: string }>(cards: T[], now: Date) {
  const today = chicagoDay(now);
  return cards.find((card) => card.day === today) ?? cards.find((card) => card.day <= today);
}

export function latestThisDay<T extends DayStory>(stories: T[], cardIds: ReadonlySet<string>, now = new Date()) {
  const cards = thisDayStories(stories).map((story) => thisDayCard(story, cardIds));
  return pickThisDayCard(cards, now);
}
