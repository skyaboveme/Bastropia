/**
 * Homepage story picker loader. Reads the live RSS, the news-article clips,
 * the TV seed, and the KV archive, then writes newly seen story Shorts back.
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
    return [
      {
        videoId,
        title: typeof item.title === 'string' ? item.title : '',
        published: typeof item.published === 'string' ? item.published : '',
        link: `https://www.youtube.com/shorts/${videoId}`,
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
          short: true,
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
  const saved = mergeStoryClips(newsClips, archive, seedStoryClips());
  const items = homeStoryVideos({ feed, saved, featured, storyIds });
  await writeStoryArchive(archiveStoryClips(feed, saved, featured, storyIds));
  return items;
}
