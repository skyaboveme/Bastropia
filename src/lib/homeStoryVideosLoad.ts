/**
 * Homepage story picker loader. Reads the live RSS, the news-article clips,
 * the TV seed, and the KV archive, then writes newly seen videos back.
 */
import { sessionKv, type SessionKv } from './sessionKv';
import { isVideoId, type DailyVideoRecord, type FeedEntry } from './dailyVideoFeed';
import {
  archiveStoryClips,
  homeStoryVideos,
  loadHomeStoryFeed,
  mergeStoryClips,
  seedStoryClips,
  storyClipsFromNews,
  type HomeStoryVideo,
  type StoryNewsInput,
} from './homeStoryVideos';

const ARCHIVE_KEY = 'home:story-clips';

function kvStore(): SessionKv | undefined {
  try {
    return sessionKv();
  } catch (error) {
    console.error('home story kv unavailable', error);
    return undefined;
  }
}

function parseArchive(value: unknown): FeedEntry[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row) => {
    if (!row || typeof row !== 'object') return [];
    const item = row as Record<string, unknown>;
    if (typeof item.videoId !== 'string' || !isVideoId(item.videoId)) return [];
    const videoId = item.videoId;
    const title = typeof item.title === 'string' ? item.title : '';
    const link = typeof item.link === 'string' ? item.link : '';
    const short =
      item.short === true ||
      /\/shorts\//i.test(link) ||
      /(?:^|\s)#shorts\b/i.test(title) ||
      (item.short !== false && !/\/watch\?v=/i.test(link));
    return [
      {
        videoId,
        title,
        published: typeof item.published === 'string' ? item.published : '',
        link: short ? `https://www.youtube.com/shorts/${videoId}` : `https://www.youtube.com/watch?v=${videoId}`,
      },
    ];
  });
}

export async function readStoryArchive(): Promise<FeedEntry[]> {
  const kv = kvStore();
  if (!kv) return [];
  try {
    return parseArchive(await kv.get(ARCHIVE_KEY, 'json'));
  } catch (error) {
    console.error('home story archive read failed', error);
    return [];
  }
}

export async function writeStoryArchive(clips: FeedEntry[]) {
  const kv = kvStore();
  if (!kv) return;
  try {
    await kv.put(
      ARCHIVE_KEY,
      JSON.stringify(
        clips.map((entry) => ({
          videoId: entry.videoId,
          title: entry.title,
          published: entry.published,
          link: entry.link,
          short: /\/shorts\//i.test(entry.link) || /(?:^|\s)#shorts\b/i.test(entry.title),
        })),
      ),
    );
  } catch (error) {
    console.error('home story archive write failed', error);
  }
}

export async function loadHomeStoryVideos(
  featured: DailyVideoRecord | null,
  news: StoryNewsInput[] = [],
): Promise<HomeStoryVideo[]> {
  const newsClips = storyClipsFromNews(news);
  const storyIds = newsClips.map((clip) => clip.videoId);
  const [feed, archive] = await Promise.all([
    loadHomeStoryFeed().catch(() => [] as FeedEntry[]),
    readStoryArchive(),
  ]);
  // Archive dates come from YouTube. News pubDate is only a fallback.
  const saved = mergeStoryClips(archive, newsClips, seedStoryClips());
  const items = homeStoryVideos({ feed, saved, featured, storyIds });
  await writeStoryArchive(archiveStoryClips(feed, saved, featured, storyIds));
  return items;
}
