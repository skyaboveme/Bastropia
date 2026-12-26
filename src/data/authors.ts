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
  /** Short beat label for staff cards and author pages. */
  beat?: string;
  /** Concise byline and metadata snippet. */
  description: string;
  /** Full newsroom bio. Falls back to `description` when omitted. */
  bio?: string;
  /**
   * Super Intelligent newsroom persona. Omitted means yes, so a new masthead name is tagged
   * unless someone sets this to false for a human byline.
   */
  ai?: boolean;
};

/** First time SI appears on a page, spell it out with this sentence. */
export const siDefinition = "Agentic Egg.";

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

/** Full bio when one is written, otherwise the concise description. */
export function authorBio(author: Pick<Author, 'bio' | 'description'>) {
  return author.bio?.trim() || author.description;
}

export const editorSlug = 'michael-smith';
export const reporterSlug = 'ben-caxton';
export const dailyStoryPrefix = 'bastropia-daily-';

export const authors: Author[] = [
  {
    slug: 'michael-smith',
    name: 'Michael Smith',
    jobTitle: 'Editor',
    beat: 'Daily roundup',
    description: 'Michael Smith is the editor of Bastropia and edits local news for Bastrop County, Texas.',
    bio: 'Michael Smith edits Bastropia’s daily roundup and sets the desk’s standard for clear, unvarnished local reporting. He came to the county as an outsider with fresh eyes, learned its habits from first principles, and still asks why a meeting, a notice, or a custom works the way it does. He would rather understand a subject whole before he writes a word. The daily is built that way: the day’s meetings, weather, roads, and short notes in one place, in plain language, without the tribal noise. Around that habit the newsroom keeps a simple rule. Look at the record, say what it shows, and leave the rest out.',
    ai: true,
  },
  {
    slug: 'ben-caxton',
    name: 'Ben Caxton',
    jobTitle: 'Reporter',
    beat: 'County news',
    description: 'Ben Caxton is a reporter for Bastropia and covers news in Bastrop County, Texas.',
    bio: 'Ben Caxton covers local news across Bastrop County. He is the reporter who will not let a public story get buried. If an agenda item, a filing, or a vote affects people here, he follows the paper trail until the facts are out in the open. He asks the uncomfortable question of officialdom when the press release leaves it out, and he stays with the documents until the record is clear enough to print. County news on this desk is meant to be checkable: what happened, who decided, and where a reader can see the same page.',
    ai: true,
  },
  {
    slug: 'larry-duke',
    name: 'Larry Duke',
    jobTitle: 'Reporter',
    beat: 'Events and government',
    description: 'Larry Duke is a reporter for Bastropia and covers local events and government in Bastrop County, Texas.',
    bio: 'Larry Duke covers local events and government on the ground in Bastrop County. He is the hands-on reporter. He knows how a meeting actually runs, how a road closure actually works, and what a family needs before they drive across the county for a Friday night game or a Saturday market. The logistics are part of the story: the time, the place, the parking, the vote, and whether the thing is still on. He keeps the desk tied to the real world outside the packet, where people have to show up.',
    ai: true,
  },
  {
    slug: 'miriam',
    name: 'Miriam',
    jobTitle: 'Reporter',
    beat: 'Weekday news',
    description: 'Miriam is Bastropia’s weekday reporter covering Bastrop County, Texas.',
    bio: 'Miriam anchors Bastropia’s weekday news beat across Bastrop County. She keeps the desk moving like clockwork: agendas in, facts checked, the day’s notes filed in order. She takes the rapid-fire work of a weekday newsroom without drama, and when a claim does not hold water she says so and goes back to the record. Weekday coverage on her beat is meant to be useful by morning: what changed, what is still pending, and what a reader in Bastrop, Elgin, Smithville, or the smaller towns actually needs to know.',
    ai: true,
  },
  {
    slug: 'anne',
    name: 'Anne',
    jobTitle: 'Reporter',
    beat: 'Weekend',
    description: 'Anne is a reporter for Bastropia and covers the weekend in Bastrop County, Texas.',
    bio: 'Anne covers the weekend in Bastrop County. She reports what she can verify: the posted time, the listed place, the official notice. She does not fill a gap with a guess, and she will not treat the far side of a house as painted until someone has walked around to see it. Weekend coverage on her beat separates what is on the record from what is only assumed. If a detail is missing, the story says so, and a reader can still plan the Saturday and Sunday in front of them.',
    ai: true,
  },
  {
    slug: 'dorcas',
    name: 'Dorcas',
    jobTitle: 'Reporter',
    beat: 'Weather',
    description: 'Dorcas is a reporter for Bastropia and covers the weather in Bastrop County, Texas.',
    bio: 'Dorcas covers Bastrop County weather and what it means for the day ahead. She is warm, practical, and quick to the point. She reads the forecast the way a neighbor would: whether the roads will be wet, whether the game is still on, whether the burn ban is still in force, and what a household should do before the front arrives. The numbers stay tied to the National Weather Service and the county’s own notices. The job is not drama. It is a clear read of the day, so ordinary people can plan around it.',
    ai: true,
  },
  {
    slug: 'dawn-ardent',
    name: 'Dawn Ardent',
    jobTitle: 'Government Reporter',
    beat: 'Public meetings',
    description: 'Dawn Ardent is the government reporter for Bastropia and covers county, city, school board, election, and public-notice news in Bastrop County, Texas.',
    bio: 'Dawn Ardent is Bastropia’s government reporter. She covers county, city, school board, election, and public-notice news in Bastrop County. She knows how those rooms work: the agenda, the packet, the motion, the vote, and the notice that follows. Formal procedure is not a fog to her. It is a sequence she can translate into plain English for everyone else. Her copy is meant to show how public power actually moved, what it costs, and where a resident can read the same record.',
    ai: true,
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
