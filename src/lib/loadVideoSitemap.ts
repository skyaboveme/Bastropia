import { getCollection } from 'astro:content';
import seedFile from '../data/tvYoutubeSeed.json' with { type: 'json' };
import { TV_HOSTED_VIDEOS } from '../data/tvHostedVideos.ts';
import { thumbnail } from '../data/videos.ts';
import { isVideoId } from './dailyVideoFeed.ts';
import {
  mergeChannelVideos,
  readChannelSitemapFeed,
  type StoryVideoRef,
  type VideoSitemapItem,
} from './videoSitemap.ts';

type SeedVideo = {
  videoId: string;
  title: string;
  published: string;
  durationSeconds?: number;
  thumbnail?: string;
};

function storyVideoItem(story: {
  id: string;
  data: {
    title: string;
    description: string;
    pubDate: Date;
    image?: string;
    video?: {
      youtube?: string;
      mp4?: string;
      src?: string;
      poster?: string;
      durationSeconds?: number;
      title?: string;
      caption?: string;
    };
  };
}): VideoSitemapItem | null {
  const video = story.data.video;
  if (!video) return null;
  const title = video.title?.trim() || story.data.title;
  const description = video.caption?.trim() || story.data.description;
  if (video.youtube && isVideoId(video.youtube)) {
    return {
      pagePath: `/news/${story.id}`,
      title,
      description,
      thumbnail: thumbnail(video.youtube, 'hqdefault'),
      publicationDate: story.data.pubDate,
      youtubeId: video.youtube,
    };
  }
  const contentUrl = video.mp4 || video.src;
  if (!contentUrl) return null;
  const poster = video.poster?.trim() || story.data.image?.trim();
  if (!poster) return null;
  return {
    pagePath: `/news/${story.id}`,
    title,
    description,
    thumbnail: poster,
    publicationDate: story.data.pubDate,
    contentUrl,
    durationSeconds: video.durationSeconds,
  };
}

function dailyPage(dateKey: string, storyIds: Set<string>) {
  const id = `bastropia-daily-${dateKey}`;
  return storyIds.has(id) ? `/news/${id}` : '/videos';
}

function dateFromPublished(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

/** Daily episodes, hosted Daily files, and story clips already stored on the site. */
export async function loadVideoSitemapItems(): Promise<VideoSitemapItem[]> {
  const news = await getCollection('news');
  const storyIds = new Set(news.map((story) => story.id));
  const items: VideoSitemapItem[] = [];
  const seen = new Set<string>();

  for (const story of news) {
    const item = storyVideoItem(story);
    if (!item) continue;
    const key = item.youtubeId || item.contentUrl || item.pagePath;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item);
  }

  for (const video of seedFile.videos as SeedVideo[]) {
    if (!isVideoId(video.videoId) || seen.has(video.videoId)) continue;
    seen.add(video.videoId);
    const published = new Date(video.published);
    const dateKey = dateFromPublished(video.published);
    items.push({
      pagePath: dailyPage(dateKey, storyIds),
      title: video.title,
      description: `${video.title}. A Bastropia Daily video.`,
      thumbnail: video.thumbnail || thumbnail(video.videoId, 'hqdefault'),
      publicationDate: Number.isNaN(published.getTime()) ? new Date() : published,
      youtubeId: video.videoId,
      durationSeconds: video.durationSeconds,
    });
  }

  for (const video of TV_HOSTED_VIDEOS) {
    const contentUrl = `https://bastropia.com/media/${video.file}`;
    if (seen.has(contentUrl)) continue;
    const poster = video.poster?.trim();
    if (!poster) continue;
    seen.add(contentUrl);
    items.push({
      pagePath: dailyPage(video.date, storyIds),
      title: video.title,
      description: `${video.title}. A Bastropia Daily video hosted on Bastropia.`,
      thumbnail: poster,
      publicationDate: new Date(`${video.date}T12:00:00Z`),
      contentUrl,
      durationSeconds: video.durationSeconds,
    });
  }

  const stories: StoryVideoRef[] = news.map((story) => ({
    id: story.id,
    youtube: story.data.video && 'youtube' in story.data.video ? story.data.video.youtube : undefined,
  }));
  const channel = await readChannelSitemapFeed();
  return mergeChannelVideos(items, channel, stories);
}
