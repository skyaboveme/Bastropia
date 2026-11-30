/**
 * Bastropia Daily on Spotify.
 *
 * The episode list is the public podcast RSS Apple Podcasts lists for the
 * Bastropia show (same titles and descriptions as open.spotify.com). Episode
 * links are filled from the public show page when a title matches. Nothing
 * here is a Spotify API credential.
 */

import { siteUrl } from '../data/site.ts';
import { formatLong } from './time.ts';

export const SPOTIFY_SHOW_ID = '2gRH3owTc2uWaZ3oM9zvC6';
export const SPOTIFY_SHOW_URL = `https://open.spotify.com/show/${SPOTIFY_SHOW_ID}`;
export const SPOTIFY_EMBED_URL = `https://open.spotify.com/embed/show/${SPOTIFY_SHOW_ID}/video?utm_source=generator`;
export const SPOTIFY_RSS_URL = 'https://anchor.fm/s/10901dfec/podcast/rss';
export const SPOTIFY_PAGE_PATH = '/spotify';

/** Opening line of the public show description. Used when the feed does not load. */
export const SPOTIFY_ABOUT =
  'Bastropia Daily is the quick daily news update for Bastrop County, Texas, from Bastropia.com.';

const USER_AGENT = 'Mozilla/5.0 (compatible; Bastropia/1.0; +https://bastropia.com)';
const TTL = 10 * 60 * 1000;
const MAX_EPISODES = 40;
const MAX_RSS_BYTES = 1_000_000;
const MAX_HTML_BYTES = 800_000;
const EPISODE_ID = /^[A-Za-z0-9]{22}$/;

export type SpotifyEpisode = {
  id: string;
  title: string;
  published: string;
  dateLabel: string;
  duration: string;
  durationSeconds: number;
  description: string;
  paragraphs: string[];
  href: string;
};

export type SpotifyShow = {
  title: string;
  description: string;
  episodes: SpotifyEpisode[];
  /** True when the feed had more episodes than the page lists. */
  truncated: boolean;
};

type ParsedEpisode = Omit<SpotifyEpisode, 'href'>;

type Cache = { at: number; show: SpotifyShow };

let cache: Cache | null = null;

export function clearSpotifyShowCache() {
  cache = null;
}

export function decodeXml(value: string) {
  return value
    .replace(/&#(\d+);/g, (_, digits: string) => String.fromCodePoint(Number(digits)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export function htmlToText(value: string) {
  const decoded = decodeXml(value);
  return decoded
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function textParagraphs(value: string) {
  return value
    .split(/\n\n+/)
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

export function normalizeTitle(value: string) {
  return value.replace(/\s+/g, ' ').replace(/^New episode\s+/i, '').trim();
}

function tagText(block: string, tag: string) {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = block.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([\\s\\S]*?))</${escaped}>`));
  return (match?.[1] ?? match?.[2] ?? '').trim();
}

/** itunes:duration is hh:mm:ss, mm:ss, or a number of seconds. */
export function durationParts(value: string) {
  const raw = value.trim();
  if (!raw) return 0;
  if (/^\d+$/.test(raw)) return Number(raw);
  const parts = raw.split(':').map((part) => Number(part));
  if (parts.some((part) => !Number.isInteger(part) || part < 0)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

export function formatDuration(total: number) {
  if (!Number.isFinite(total) || total <= 0) return '';
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const bits: string[] = [];
  if (hours) bits.push(`${hours} hr`);
  if (minutes) bits.push(`${minutes} min`);
  if (seconds) bits.push(`${seconds} sec`);
  return bits.join(' ');
}

export function isoDuration(total: number) {
  if (!Number.isFinite(total) || total <= 0) return '';
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `PT${hours ? `${hours}H` : ''}${minutes ? `${minutes}M` : ''}${seconds ? `${seconds}S` : ''}`;
}

export function metaDescription(value: string) {
  const flat = value.replace(/\s+/g, ' ').trim();
  if (flat.length <= 160) return flat;
  const cut = flat.slice(0, 157);
  const space = cut.lastIndexOf(' ');
  return `${(space > 80 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

export function spotifyEpisodeUrl(id: string | undefined) {
  if (!id || !EPISODE_ID.test(id)) return SPOTIFY_SHOW_URL;
  return `https://open.spotify.com/episode/${id}`;
}

/** Title to Spotify episode id, from the public show HTML. */
export function parseSpotifyEpisodeLinks(html: string) {
  const links = new Map<string, string>();
  const pattern =
    /href="(?:https:\/\/open\.spotify\.com)?\/episode\/([A-Za-z0-9]{22})(?:\?[^"]*)?"([^>]{0,240})>([\s\S]{0,500}?)<\/a>/gi;
  for (const match of html.matchAll(pattern)) {
    const id = match[1];
    const title = normalizeTitle(htmlToText(match[3] ?? ''));
    if (!title || links.has(title)) continue;
    links.set(title, id);
  }
  return links;
}

export function parseSpotifyRss(xml: string): { title: string; description: string; episodes: ParsedEpisode[] } | null {
  if (!/<rss\b/i.test(xml) && !/<channel\b/i.test(xml)) return null;
  const head = xml.split(/<item\b/i)[0] ?? '';
  const title = normalizeTitle(htmlToText(tagText(head, 'title'))) || 'Bastropia';
  const description = htmlToText(tagText(head, 'description'));
  const episodes: ParsedEpisode[] = [];
  for (const match of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const block = match[1];
    const episodeTitle = normalizeTitle(htmlToText(tagText(block, 'title')));
    if (!episodeTitle) continue;
    const publishedRaw = tagText(block, 'pubDate');
    const time = Date.parse(publishedRaw);
    const published = Number.isFinite(time) ? new Date(time).toISOString() : '';
    const seconds = durationParts(tagText(block, 'itunes:duration'));
    const descriptionText = htmlToText(tagText(block, 'description') || tagText(block, 'itunes:summary'));
    episodes.push({
      id: tagText(block, 'guid') || episodeTitle,
      title: episodeTitle,
      published,
      dateLabel: published ? formatLong(new Date(published)) : '',
      duration: formatDuration(seconds),
      durationSeconds: seconds,
      description: descriptionText,
      paragraphs: textParagraphs(descriptionText),
    });
  }
  episodes.sort((a, b) => {
    const left = a.published ? Date.parse(a.published) : 0;
    const right = b.published ? Date.parse(b.published) : 0;
    return right - left;
  });
  return { title, description, episodes };
}

export function buildSpotifyShow(rssXml: string, showHtml = ''): SpotifyShow | null {
  const parsed = parseSpotifyRss(rssXml);
  if (!parsed) return null;
  const links = parseSpotifyEpisodeLinks(showHtml);
  const truncated = parsed.episodes.length > MAX_EPISODES;
  const episodes = parsed.episodes.slice(0, MAX_EPISODES).map((episode) => ({
    ...episode,
    href: spotifyEpisodeUrl(links.get(normalizeTitle(episode.title))),
  }));
  return {
    title: parsed.title,
    description: parsed.description,
    episodes,
    truncated,
  };
}

async function pull(url: string, fetchImpl: typeof fetch, limit: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetchImpl(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'user-agent': USER_AGENT,
        accept: 'application/rss+xml, application/xml, text/xml, text/html;q=0.8, */*;q=0.5',
      },
    });
    if (!response.ok) throw new Error(String(response.status));
    const length = Number(response.headers.get('content-length') ?? '');
    if (Number.isFinite(length) && length > limit * 2) throw new Error('too large');
    return (await response.text()).slice(0, limit);
  } finally {
    clearTimeout(timer);
  }
}

/** Newest episodes from the public feed, with Spotify links when the show page names them. */
export async function loadSpotifyShow(fetchImpl: typeof fetch = fetch): Promise<SpotifyShow | null> {
  if (cache && Date.now() - cache.at < TTL) return cache.show;
  try {
    const [rssResult, pageResult] = await Promise.allSettled([
      pull(SPOTIFY_RSS_URL, fetchImpl, MAX_RSS_BYTES),
      pull(SPOTIFY_SHOW_URL, fetchImpl, MAX_HTML_BYTES),
    ]);
    if (rssResult.status !== 'fulfilled') throw rssResult.reason;
    const show = buildSpotifyShow(rssResult.value, pageResult.status === 'fulfilled' ? pageResult.value : '');
    if (!show) throw new Error('empty feed');
    cache = { at: Date.now(), show };
    return show;
  } catch (error) {
    console.error('Spotify show fetch failed', error);
    return cache?.show ?? null;
  }
}

export function spotifySeriesNode(show: SpotifyShow) {
  const page = new URL(SPOTIFY_PAGE_PATH, siteUrl).toString();
  return {
    '@type': 'PodcastSeries',
    name: show.title || 'Bastropia',
    description: show.description || SPOTIFY_ABOUT,
    url: page,
    webFeed: SPOTIFY_RSS_URL,
    sameAs: [SPOTIFY_SHOW_URL],
    ...(show.episodes.length
      ? {
          episode: show.episodes.slice(0, 12).map((episode) => ({
            '@type': 'PodcastEpisode',
            name: episode.title,
            ...(episode.description ? { description: episode.description.replace(/\s+/g, ' ').trim() } : {}),
            ...(episode.published ? { datePublished: episode.published } : {}),
            url: episode.href,
            ...(episode.durationSeconds ? { timeRequired: isoDuration(episode.durationSeconds) } : {}),
          })),
        }
      : {}),
  };
}
