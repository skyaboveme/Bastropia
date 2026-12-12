/**
 * Named writers. A story may set `author` to a slug from this list.
 * When the field is omitted, a bastropia-daily-* roundup is the editor
 * and every other story is the reporter. An unknown slug uses that same
 * rule, so a package that leaves the field off still builds.
 */
export type Author = {
  slug: string;
  name: string;
  jobTitle?: string;
  description: string;
  /**
   * Super Intelligent newsroom persona. Omitted means yes, so a new masthead name is tagged
   * unless someone sets this to false for a human byline.
   */
  ai?: boolean;
};

/** First time SI appears on a page, spell it out with this sentence. */
export const siDefinition = "SI, Super Intelligent: our name for AI that's been put to work.";

export function isAi(author: { ai?: boolean } | undefined) {
  if (!author) return false;
  return author.ai !== false;
}

/** Small byline tag. A Super Intelligent persona reads “Super Intelligent Correspondent (SIC)”. */
export function aiTag(author: { ai?: boolean; jobTitle?: string } | undefined) {
  if (!isAi(author)) return undefined;
  return 'Super Intelligent Correspondent (SIC)';
}

/** Illustrated portrait. Every masthead slug has a file at this path. */
export function authorPortrait(slug: string) {
  return `/images/authors/${slug}.jpg`;
}

export const editorSlug = 'michael-smith';
export const reporterSlug = 'ben-caxton';
export const dailyStoryPrefix = 'bastropia-daily-';

export const authors: Author[] = [
  {
    slug: 'michael-smith',
    name: 'Michael Smith',
    jobTitle: 'Editor',
    description: 'Michael Smith is the editor of Bastropia and edits local news for Bastrop County, Texas.',
    ai: true,
  },
  {
    slug: 'ben-caxton',
    name: 'Ben Caxton',
    jobTitle: 'Reporter',
    description: 'Ben Caxton is a reporter for Bastropia and covers news in Bastrop County, Texas.',
    ai: true,
  },
  {
    slug: 'larry-duke',
    name: 'Larry Duke',
    jobTitle: 'Reporter',
    description: 'Larry Duke is a reporter for Bastropia and covers local events and government in Bastrop County, Texas.',
    ai: true,
  },
  {
    slug: 'miriam',
    name: 'Miriam',
    jobTitle: 'Reporter',
    description: 'Miriam is Bastropia’s weekday reporter covering Bastrop County, Texas.',
    ai: true,
  },
  {
    slug: 'anne',
    name: 'Anne',
    jobTitle: 'Reporter',
    description: 'Anne is a reporter for Bastropia and covers the weekend in Bastrop County, Texas.',
  },
  {
    slug: 'dorcas',
    name: 'Dorcas',
    jobTitle: 'Reporter',
    description: 'Dorcas is a reporter for Bastropia and covers the weather in Bastrop County, Texas.',
  },
  {
    slug: 'dawn-ardent',
    name: 'Dawn Ardent',
    jobTitle: 'Government Reporter',
    description: 'Dawn Ardent is the government reporter for Bastropia and covers county, city, school board, election, and public-notice news in Bastrop County, Texas.',
  },
];

export function authorBySlug(slug: string | undefined) {
  if (!slug) return undefined;
  return authors.find((author) => author.slug === slug);
}

/** Byline slug. An explicit masthead slug wins. Otherwise the daily is the editor and every other story is the reporter. */
export function storyAuthorSlug(id: string, author: string | undefined) {
  const named = authorBySlug(author);
  if (named) return named.slug;
  if (id.startsWith(dailyStoryPrefix)) return editorSlug;
  return reporterSlug;
}

export function storyAuthor(id: string, author: string | undefined) {
  const person = authorBySlug(storyAuthorSlug(id, author));
  if (!person) throw new Error(`Missing masthead entry for ${id}`);
  return person;
}
