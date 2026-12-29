import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { categories, cities, tiers } from './data/taxonomy';

const events = defineCollection({
  loader: glob({ base: './src/content/events', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    start: z.coerce.date(),
    end: z.coerce.date().optional(),
    schedule: z.enum(['timed', 'all-day', 'agenda']),
    city: z.enum(cities),
    venue: z.string(),
    address: z.string().optional(),
    phone: z.string().optional(),
    category: z.enum(categories),
    cost: z.string(),
    tier: z.enum(tiers),
    /** BCC public-feed flag. 1 and true both count. */
    featured: z.boolean().optional(),
    /** BCC public-feed flag. 1 and true both count. */
    pinned: z.boolean().optional(),
    /** BCC tier before it is mapped onto community, spotlight, or featured. */
    bccTier: z.string().optional(),
    organizer: z.string().optional(),
    /** Named act. Omit when the listing does not name one. */
    performer: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]).optional(),
    eventStatus: z.enum(['scheduled', 'cancelled', 'postponed', 'rescheduled', 'moved-online']).optional(),
    attendanceMode: z.enum(['offline', 'online', 'mixed']).optional(),
    sourceUrl: z.string().url().optional(),
    sourceLabel: z.string().optional(),
    /** Organizer ticket or event page from the BCC eventUrl field. */
    ticketUrl: z.string().url().optional(),
    streamUrl: z.string().url().optional(),
    image: z.string().optional(),
    /** When the listing was first posted. Sitemap lastmod falls back to this. */
    published: z.coerce.date().optional(),
    /** Last edit to the listing. Sitemap lastmod uses this first. BCC fills it from updatedAt. */
    updated: z.coerce.date().optional(),
  }),
});

const news = defineCollection({
  loader: glob({ base: './src/content/news', pattern: '**/*.{md,mdx}' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    /** Document title when it should differ from the story name. */
    seoTitle: z.string().min(1).optional(),
    /** Direct answer shown as the story lede. The description stays the meta. */
    answer: z.string().min(1).optional(),
    /**
     * Question the `answer` field replies to, such as "Is the Bastrop Whataburger open?"
     * When both are set, the story shows an answer box above the body and FAQPage JSON-LD.
     * Stories that omit either field keep the current layout.
     */
    answerQuestion: z.string().min(1).optional(),
    faqs: z
      .array(
        z.object({
          q: z.string().min(1),
          a: z.string().min(1),
        }),
      )
      .max(8)
      .optional(),
    pubDate: z.coerce.date(),
    /** Set when the story is corrected. dateModified and the visible Updated line use this only. */
    updated: z.coerce.date().optional(),
    /** Optional correction note shown on the story. Omit it when the story has not been corrected. */
    correction: z.string().trim().min(1).optional(),
    /** Date of the correction note. Falls back to `updated`, then `pubDate`. */
    correctionDate: z.coerce.date().optional(),
    /** Optional key-points paragraph. When omitted, the page uses keyFacts, then description. */
    summary: z.string().min(1).optional(),
    place: z.string(),
    /**
     * Slug from src/data/authors.ts. Optional.
     * Omitted (or unknown) on bastropia-daily-* is Michael Smith. Every other story is Ben Caxton.
     * author: larry-duke is valid for local event stories and government stories
     * (commissioners court, city council, school board, agendas, elections, taxes, public-body decisions).
     * Daily stays Michael Smith. Weather, sports, business, crime, and the history feature stay Ben Caxton
     * unless the story itself is an event or government story.
     * author: anne covers the weekend (WeekEnd and this-weekend stories).
     * author: dorcas covers weather.
     * author: dawn-ardent is Dawn Ardent, Government Reporter, for county, city, school board,
     * election, and public-notice stories.
     * A Reporter package that leaves the field off still builds.
     */
    author: z.string().min(1).optional(),
    /** Short bullets copied into the article abstract. Also the fallback for the infographic when `stats` is omitted. */
    keyFacts: z.array(z.string().min(1)).max(8).optional(),
    /**
     * Infographic figures under the hero. Each card is a big figure, a short label,
     * and an optional note or source. Use only numbers already in the story.
     * When omitted, the page builds cards from keyFacts. See docs/news-format.md.
     */
    stats: z
      .array(
        z.object({
          value: z.string().min(1),
          label: z.string().min(1),
          note: z.string().min(1).optional(),
          source: z.string().min(1).optional(),
        }),
      )
      .max(8)
      .optional(),
    sourceUrl: z.string().url().optional(),
    sourceLabel: z.string().optional(),
    /** Facebook post for this story. The page uses the Bastropia page when this is omitted. */
    facebookPostUrl: z.string().url().optional(),
    /** Topic slug. Links the story to /news/topic/<thread>. */
    thread: z.string().trim().min(1).optional(),
    /** Visible name for `thread`. */
    threadTitle: z.string().trim().min(1).optional(),
    /** Other topic slugs related to this story. */
    relatedThreads: z.array(z.string().trim().min(1)).optional(),
    /** Named sources. Rendered after the FAQ when the body has no Sources section. */
    sources: z
      .array(
        z.object({
          name: z.string().trim().min(1),
          url: z.string().url(),
        }),
      )
      .optional(),
    /** Tie-break only. The homepage lead is the newest pubDate. An older lead: true does not stay on top. */
    lead: z.boolean().optional(),
    /** Wire slug or URL to hide on the homepage when it is not the sourceUrl. */
    covers: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]).optional(),
    image: z.string().optional(),
    imageAlt: z.string().optional(),
    imageCredit: z.string().optional(),
    /**
     * Optional clip near the top of the story, after the lead photo.
     * `youtube` is the 11-character id. Hosted reels use `mp4` or `src`
     * on https://media.bastropia.com/. `vertical` sizes a 9:16 player.
     */
    video: z
      .union([
        z.object({
          youtube: z.string().regex(/^[\w-]{11}$/),
          vertical: z.boolean().optional(),
          /** Accessible title for the player. Defaults to the story headline. */
          title: z.string().trim().min(1).optional(),
          /** Heading above the player. */
          heading: z.string().trim().min(1).optional(),
          /** Caption under the player. */
          caption: z.string().trim().min(1).optional(),
        }),
        z
          .object({
            mp4: z
              .string()
              .url()
              .regex(/^https:\/\/media\.bastropia\.com\/.+\.mp4(?:$|\?)/i)
              .optional(),
            src: z
              .string()
              .url()
              .regex(/^https:\/\/media\.bastropia\.com\/.+\.mp4(?:$|\?)/i)
              .optional(),
            poster: z.string().url().optional(),
            durationSeconds: z.number().positive().optional(),
            vertical: z.boolean().optional(),
            title: z.string().trim().min(1).optional(),
            heading: z.string().trim().min(1).optional(),
            caption: z.string().trim().min(1).optional(),
          })
          .refine((clip) => Boolean(clip.mp4 || clip.src), { message: 'Hosted story video needs mp4 or src' }),
      ])
      .optional(),
    /** Optional desk tags used to suggest related stories. */
    tags: z.array(z.string().min(1)).optional(),
    /** Short civic status shown near the story header, such as Proposed or Bids Open. */
    status: z.string().trim().min(1).max(40).optional(),
    /**
     * Two to five key figures or dates already stated in the story.
     * Shown as an At a glance card near the top of the body.
     */
    atAGlance: z
      .array(
        z.object({
          label: z.string().trim().min(1),
          value: z.string().trim().min(1),
        }),
      )
      .min(2)
      .max(5)
      .optional(),
  }),
});

const updates = defineCollection({
  loader: glob({ base: './src/content/updates', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    agency: z.string(),
    sourceUrl: z.string().url(),
    sourceLabel: z.string(),
  }),
});

const decisions = defineCollection({
  loader: glob({ base: './src/content/decisions', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    meetingDate: z.preprocess(
      (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : value),
      z.string(),
    ),
    pubDate: z.coerce.date(),
    sourceUrl: z.string().url(),
    sourceLabel: z.string(),
    decided: z.boolean(),
  }),
});

const social = defineCollection({
  loader: glob({ base: './src/content/social', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    pubDate: z.coerce.date(),
    group: z.string(),
    groupUrl: z.string().url(),
    tier: z.enum(['primary', 'standout']),
    topic: z.string().optional(),
    city: z.string().optional(),
    sourceUrl: z.string().url().optional(),
  }),
});

const guides = defineCollection({
  loader: glob({ base: './src/content/guides', pattern: '**/*.mdx' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    /** Direct answer shown under the title. Two or three sentences. */
    answer: z.string().min(1),
    updated: z.coerce.date(),
    towns: z.array(z.enum(cities)).min(1),
    heroImage: z.string().optional(),
    faqs: z
      .array(
        z.object({
          q: z.string().min(1),
          a: z.string().min(1),
        }),
      )
      .max(8)
      .optional(),
    keyFacts: z.array(z.string().min(1)).max(8).optional(),
    sources: z
      .array(
        z.object({
          title: z.string().min(1),
          url: z.string().url(),
        }),
      )
      .min(1),
  }),
});

export const collections = { events, news, updates, decisions, social, guides };
