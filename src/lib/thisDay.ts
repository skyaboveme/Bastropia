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

export function thisDayStories<T extends DayStory>(stories: T[]) {
  return stories.filter(isThisDayStory).sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime());
}

export function latestThisDay<T extends DayStory>(stories: T[], cardIds: ReadonlySet<string>) {
  const story = thisDayStories(stories)[0];
  if (!story) return undefined;
  const image = thisDayImage(story.id, story.data.image, cardIds);
  return {
    id: story.id,
    title: story.data.title,
    href: `/news/${story.id}`,
    when: thisDayWhen(story),
    image,
    alt: story.data.imageAlt?.trim() || story.data.title,
  };
}
