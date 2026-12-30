/**
 * Continuing-story hubs at /topics and /topics/<slug>.
 * Matching uses the story slug, title, dek, tags, and thread — the same
 * fields relatedStories reads — plus a short keyword list for each hub.
 */

export type TopicHub = {
  slug: string;
  title: string;
  shortTitle: string;
  intro: string;
  description: string;
  answerQuestion: string;
  answer: string;
  faqs: { q: string; a: string }[];
  keywords: RegExp[];
  tags: string[];
};

export type HubStory = {
  id: string;
  title: string;
  description?: string;
  place: string;
  pubDate: Date;
  tags?: string[];
  thread?: string;
  relatedThreads?: string[];
  image?: string;
  imageAlt?: string;
  sourceLabel?: string;
  sourceUrl?: string;
  video?: { youtube?: string; title?: string; mp4?: string; src?: string } | null;
};

export type HubEvent = {
  id: string;
  title: string;
  summary: string;
  venue: string;
  city: string;
  start: Date;
};

export type HubVideo = {
  href: string;
  title: string;
  published: Date;
  youtube?: string;
  poster?: string;
};

export const TOPIC_HUBS: TopicHub[] = [
  {
    slug: 'sh-71-and-roads',
    title: 'SH 71 & Bastrop County Roads',
    shortTitle: 'SH 71 & roads',
    intro:
      'Overpasses, traffic lights, and TxDOT work on SH 71, SH 95, FM 969, FM 1209, and US 290. These stories follow the road projects that change how Bastrop County drives.',
    description:
      'Bastropia stories on SH 71 overpasses, SH 95, FM 969, FM 1209, US 290, and other Bastrop County road projects.',
    answerQuestion: 'What road projects is Bastropia following in Bastrop County?',
    answer:
      'This hub collects Bastropia stories on SH 71 overpasses and remaining traffic lights, plus SH 95, FM 969, FM 1209, US 290, and related TxDOT work. Each card opens the original story. Confirm bids, closures, and construction dates with TxDOT or the county.',
    faqs: [
      {
        q: 'Where can I read about SH 71 overpasses in Bastrop County?',
        a: 'Open the stories on this page. They cover Pope Bend Road, Tucker Hill Lane, FM 1209, and other SH 71 work as Bastropia has reported it.',
      },
      {
        q: 'Does this page list live highway closures?',
        a: 'No. Live closures and crashes stay on /roads and /traffic. This hub is the continuing news file.',
      },
    ],
    keywords: [
      /\bsh[\s-]?71\b/i,
      /\bstate highway 71\b/i,
      /\bsh[\s-]?95\b/i,
      /\bfm[\s-]?969\b/i,
      /\bfm[\s-]?1209\b/i,
      /\bus[\s-]?290\b/i,
      /\btxdot\b/i,
      /\boverpass(?:es)?\b/i,
      /\bpope bend\b/i,
      /\btucker hill\b/i,
    ],
    tags: ['roads', 'txdot', 'infrastructure', 'roads-and-utilities'],
  },
  {
    slug: 'fm-1209-spacex-boring',
    title: 'FM 1209, SpaceX & The Boring Company',
    shortTitle: 'FM 1209, SpaceX & Boring',
    intro:
      'Starlink, The Boring Company, and the growth and permits around FM 1209. These stories follow the industrial corridor east of Bastrop.',
    description:
      'Bastropia stories on FM 1209, SpaceX, Starlink, The Boring Company, and related permits and growth in Bastrop County.',
    answerQuestion: 'What is happening on FM 1209 with SpaceX and The Boring Company?',
    answer:
      'This hub collects Bastropia stories on SpaceX and Starlink at FM 1209, The Boring Company in Bastrop County, and the road, utility, and permit filings tied to that corridor. Each card opens the original story. Confirm project filings with TDLR, the county, or the company.',
    faqs: [
      {
        q: 'Where is the SpaceX Starlink campus in Bastrop County?',
        a: 'Bastropia stories place the Starlink work on FM 1209 in Bastrop. Open a story on this page for the address and filing named in that report.',
      },
      {
        q: 'Does this hub cover The Boring Company?',
        a: 'Yes. Stories that name The Boring Company, Hyperloop, or the Bastrop tunneling work are listed here when they match.',
      },
    ],
    keywords: [
      /\bfm[\s-]?1209\b/i,
      /\bspacex\b/i,
      /\bstarlink\b/i,
      /\bboring company\b/i,
      /\bthe boring\b/i,
      /\bhyperloop\b/i,
    ],
    tags: ['spacex', 'starlink', 'boring'],
  },
  {
    slug: 'property-taxes',
    title: 'Bastrop County Property Taxes & Budgets',
    shortTitle: 'Property taxes & budgets',
    intro:
      'Tax rates, appraisal values, county and city budgets, school district rates, bonds, and assessments. These stories follow the bills and votes that set what property owners pay.',
    description:
      'Bastropia stories on Bastrop County property taxes, appraisal values, city and ISD budgets, bonds, and assessments.',
    answerQuestion: 'Where does Bastropia cover Bastrop County property taxes and budgets?',
    answer:
      'This hub collects Bastropia stories on county, city, and school tax rates, appraisal values, adopted budgets, bonds, and special assessments. Each card opens the original story. Your bill and the deadline on it come from the Bastrop County Tax Office.',
    faqs: [
      {
        q: 'Who mails Bastrop County property tax bills?',
        a: 'The Bastrop County Tax Office. Stories on this hub report mailing dates, due dates, and rates as the county, cities, and school districts have posted them.',
      },
      {
        q: 'Are school tax rates included?',
        a: 'Yes. Stories that name a Bastrop, Elgin, Smithville, or other county ISD tax rate, levy, or bond are listed here when they match.',
      },
    ],
    keywords: [
      /\bproperty tax(?:es)?\b/i,
      /\btax rates?\b/i,
      /\btax bills?\b/i,
      /\btax levy\b/i,
      /\bappraisal(?:s| district)?\b/i,
      /\btaxable value\b/i,
      /\b(?:county|city|isd) budget\b/i,
      /\bbonds?\b/i,
      /\bproposition a\b/i,
    ],
    tags: ['taxes', 'tax', 'budget', 'appraisal'],
  },
  {
    slug: 'water-and-power-plants',
    title: 'Water, Groundwater & Power Plants',
    shortTitle: 'Water & power plants',
    intro:
      'TCEQ permits, the Cedar Creek and Pacifico gas plants, Lost Pines Groundwater Conservation District rules, and local utilities. These stories follow water supply and power projects that affect Bastrop County.',
    description:
      'Bastropia stories on TCEQ permits, Cedar Creek and Pacifico gas plants, Lost Pines groundwater, and Bastrop County utilities.',
    answerQuestion: 'What is Bastropia reporting on water, groundwater, and power plants?',
    answer:
      'This hub collects Bastropia stories on TCEQ air and water permits, the Cedar Creek and Pacifico gas-plant filings, Lost Pines Groundwater Conservation District rules, and related utility work. Each card opens the original story. Permit status comes from TCEQ or the district named in that story.',
    faqs: [
      {
        q: 'Where can I read about the Cedar Creek gas plant?',
        a: 'Stories that name the Cedar Creek or Pacifico gas plant, TCEQ, or the related data-center power filings are listed on this page.',
      },
      {
        q: 'Does this hub cover groundwater?',
        a: 'Yes. Stories that name Lost Pines Groundwater Conservation District, aquifers, or Bastrop County groundwater supply are listed here when they match.',
      },
    ],
    keywords: [
      /\btceq\b/i,
      /\btexas commission on environmental quality\b/i,
      /\bgas plant\b/i,
      /\bpower plant\b/i,
      /\bpacifico\b/i,
      /\blost pines\b/i,
      /\bgroundwater\b/i,
      /\baquifer\b/i,
      /\bdata center\b/i,
      /\bwcid\b/i,
    ],
    tags: ['tceq', 'water', 'groundwater', 'utilities'],
  },
];

const HUB_BY_SLUG = new Map(TOPIC_HUBS.map((hub) => [hub.slug, hub]));

export function topicHubBySlug(slug: string) {
  return HUB_BY_SLUG.get(slug) ?? null;
}

export function topicHubSlugs() {
  return TOPIC_HUBS.map((hub) => hub.slug);
}

function isRoundup(story: Pick<HubStory, 'id' | 'thread'>) {
  const thread = (story.thread || '').trim().toLowerCase();
  return (
    story.id.startsWith('bastropia-daily-') ||
    story.id.startsWith('bastropia-week-in-review-') ||
    story.id.startsWith('this-day-in-bastrop-county-history-') ||
    story.id.startsWith('this-week-in-bastrop-county-history-') ||
    thread === 'daily-briefing' ||
    thread === 'week-in-review' ||
    thread === 'this-day'
  );
}

function tagSet(tags: string[] | undefined) {
  const set = new Set<string>();
  for (const tag of tags ?? []) {
    const key = tag.trim().toLowerCase();
    if (key) set.add(key);
  }
  return set;
}

export function hubStoryText(story: HubStory) {
  return [story.id, story.title, story.description, story.place, ...(story.tags ?? []), story.thread, ...(story.relatedThreads ?? [])]
    .filter(Boolean)
    .join('\n');
}

export function matchesHub(text: string, hub: TopicHub) {
  return hub.keywords.some((pattern) => pattern.test(text));
}

export function storyMatchesHub(story: HubStory, hub: TopicHub) {
  if (isRoundup(story)) return false;
  const tags = tagSet(story.tags);
  if (hub.tags.some((tag) => tags.has(tag))) return true;
  const thread = (story.thread || '').trim().toLowerCase();
  if (thread && hub.tags.includes(thread)) return true;
  return matchesHub(hubStoryText(story), hub);
}

function byNewest<T extends { pubDate?: Date; published?: Date; start?: Date; id?: string; href?: string }>(a: T, b: T) {
  const aTime = (a.pubDate ?? a.published ?? a.start)?.getTime() ?? 0;
  const bTime = (b.pubDate ?? b.published ?? b.start)?.getTime() ?? 0;
  if (bTime !== aTime) return bTime - aTime;
  const aKey = a.id ?? a.href ?? '';
  const bKey = b.id ?? b.href ?? '';
  return aKey < bKey ? -1 : aKey > bKey ? 1 : 0;
}

export function storiesForHub(stories: HubStory[], hub: TopicHub) {
  return stories.filter((story) => storyMatchesHub(story, hub)).sort(byNewest);
}

export function eventsForHub(events: HubEvent[], hub: TopicHub, now = new Date()) {
  return events
    .filter((event) => event.start.getTime() >= now.getTime() - 12 * 60 * 60 * 1000)
    .filter((event) => matchesHub([event.title, event.summary, event.venue, event.city].join('\n'), hub))
    .sort((a, b) => a.start.getTime() - b.start.getTime() || (a.id < b.id ? -1 : 1));
}

export function videosForHub(stories: HubStory[], hub: TopicHub, extra: HubVideo[] = []) {
  const videos: HubVideo[] = [];
  const seen = new Set<string>();
  for (const story of storiesForHub(stories, hub)) {
    const youtube = story.video?.youtube?.trim();
    const hosted = story.video?.mp4 || story.video?.src;
    if (!youtube && !hosted) continue;
    const key = youtube || hosted || story.id;
    if (seen.has(key)) continue;
    seen.add(key);
    videos.push({
      href: `/news/${story.id}`,
      title: story.video?.title?.trim() || story.title,
      published: story.pubDate,
      youtube: youtube || undefined,
    });
  }
  for (const video of extra) {
    const key = video.youtube || video.href;
    if (seen.has(key)) continue;
    if (!matchesHub(video.title, hub)) continue;
    seen.add(key);
    videos.push(video);
  }
  return videos.sort(byNewest);
}

export function hubStoryFromEntry(story: {
  id: string;
  data: {
    title: string;
    description?: string;
    place: string;
    pubDate: Date;
    tags?: string[];
    thread?: string;
    relatedThreads?: string[];
    image?: string;
    imageAlt?: string;
    sourceLabel?: string;
    sourceUrl?: string;
    video?: HubStory['video'];
  };
}): HubStory {
  return {
    id: story.id,
    title: story.data.title,
    description: story.data.description,
    place: story.data.place,
    pubDate: story.data.pubDate,
    tags: story.data.tags,
    thread: story.data.thread,
    relatedThreads: story.data.relatedThreads,
    image: story.data.image,
    imageAlt: story.data.imageAlt,
    sourceLabel: story.data.sourceLabel,
    sourceUrl: story.data.sourceUrl,
    video: story.data.video ?? null,
  };
}
