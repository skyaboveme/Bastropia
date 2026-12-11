/**
 * Homepage lead and wire-duplicate hiding, both driven by news frontmatter.
 * The lead is the story with the newest publish time. `lead: true` only
 * breaks a tie at that exact time. An older pin does not stay on top.
 * A this-day history story never takes the lead slot.
 */

type Dated = { id: string; data: { pubDate: Date; lead?: boolean; thread?: string | null } };

function isThisDayLead(story: Dated) {
  return (story.data.thread || '').trim().toLowerCase() === 'this-day';
}

type CoverFields = {
  sourceUrl?: string;
  /** Wire slug or URL this desk story covers when it is not the sourceUrl. */
  covers?: string | string[];
};

/** Used when no eligible story has its own photo, so the hero is never empty. */
export const HERO_FALLBACK_IMAGE = '/images/header/news.webp';

/** Newest story that has a real photo. If none do, the newest story, which the page pairs with a fallback. */
export function heroLead<T extends { image?: string }>(stories: T[]): T | undefined {
  if (!stories.length) return undefined;
  return stories.find((story) => Boolean(story.image?.trim())) ?? stories[0];
}

export function pinnedLeadHref(stories: Dated[]): string | undefined {
  const eligible = stories.filter((story) => !isThisDayLead(story));
  if (!eligible.length) return undefined;
  const ranked = [...eligible].sort((a, b) => {
    const byDate = b.data.pubDate.getTime() - a.data.pubDate.getTime();
    if (byDate) return byDate;
    const pin = Number(b.data.lead === true) - Number(a.data.lead === true);
    if (pin) return pin;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  return `/news/${ranked[0].id}`;
}

function slugFromUrl(sourceUrl: string | undefined): string[] {
  if (!sourceUrl) return [];
  let pathname: string;
  try {
    pathname = new URL(sourceUrl).pathname;
  } catch {
    return [];
  }
  const segment = decodeURIComponent(pathname.replace(/\/+$/, '').split('/').pop() ?? '').trim();
  if (segment.length < 16 || !/[a-z]/i.test(segment)) return [];
  const tokens = [segment];
  const comma = segment.indexOf(',');
  if (comma !== -1) {
    const rest = segment.slice(comma + 1);
    if (rest.length >= 16 && /[a-z]/i.test(rest)) tokens.push(rest);
  }
  return tokens;
}

export function coverTokens(story: { data: CoverFields }): string[] {
  const tokens = slugFromUrl(story.data.sourceUrl);
  const extra = story.data.covers;
  const listed = typeof extra === 'string' ? [extra] : extra ?? [];
  for (const item of listed) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    if (/^https?:\/\//i.test(trimmed)) tokens.push(...slugFromUrl(trimmed));
    else if (trimmed.length >= 16) tokens.push(trimmed);
  }
  return [...new Set(tokens)];
}

export function coveredWire(href: string, stories: { data: CoverFields }[]): boolean {
  return stories.some((story) => coverTokens(story).some((token) => href.includes(token)));
}
