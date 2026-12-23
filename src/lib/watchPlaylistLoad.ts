import { youtubeChannel } from '../data/site';
import { currentDailyVideo } from './dailyVideo';
import { fetchChannelFeed, type FeedEntry } from './dailyVideoFeed';
import { latestChannelVideos, parseChannelVideos, type LatestVideo } from './youtubeLatest';
import { DAILY_PLAYLIST_LIMIT, dailyItems, dailyItemsFromChannel, localItems, watchPlaylist, type WatchItem } from './watchPlaylist';

const CHANNEL_VIDEOS_URL = `${youtubeChannel}/videos`;

async function bastropiaChannelVideos() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(CHANNEL_VIDEOS_URL, {
      signal: controller.signal,
      headers: {
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
        accept: 'text/html',
      },
    });
    if (!response.ok) throw new Error(`channel page status ${response.status}`);
    return parseChannelVideos(await response.text(), 12);
  } finally {
    clearTimeout(timer);
  }
}

/** Newest Daily episodes, then one recent video from each local channel. */
export async function loadWatchPlaylist(now = Date.now()): Promise<WatchItem[]> {
  const [featured, entries, locals] = await Promise.all([
    currentDailyVideo().catch((error) => {
      console.error('watch playlist daily video failed', error);
      return null;
    }),
    fetchChannelFeed().catch((error) => {
      console.error('watch playlist channel feed failed', error);
      return [] as FeedEntry[];
    }),
    latestChannelVideos().catch((error) => {
      console.error('watch playlist local videos failed', error);
      return [] as LatestVideo[];
    }),
  ]);
  let daily = dailyItems(entries, featured, now);
  if (daily.length < 3) {
    try {
      const extra = dailyItemsFromChannel(await bastropiaChannelVideos(), daily.length ? null : featured, now);
      const seen = new Set(daily.map((item) => item.videoId));
      for (const item of extra) {
        if (seen.has(item.videoId)) continue;
        seen.add(item.videoId);
        daily.push(item);
        if (daily.length >= DAILY_PLAYLIST_LIMIT) break;
      }
    } catch (error) {
      console.error('watch playlist channel page failed', error);
    }
  }
  return watchPlaylist(daily, localItems(locals));
}
