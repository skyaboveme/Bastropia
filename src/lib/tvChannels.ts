/**
 * Channel pills and on-demand playlists for /tv. Live 24/7 stays the default
 * synchronized broadcast; the other channels are hosted playlists.
 */
import { councilPlaylist } from './tvCityCouncil.ts';
import type { GridCatalog, GridItem, GridVideo } from './tvGrid.ts';

export type ChannelId = 'live' | 'news' | 'stories' | 'movies' | 'classics' | 'council';
export type PlayMode = 'live' | 'channel' | 'ondemand';

export type ChannelDef = { id: ChannelId; label: string; live: boolean };

export const TV_CHANNELS: ChannelDef[] = [
  { id: 'live', label: 'Live 24/7', live: true },
  { id: 'news', label: "Today's News", live: false },
  { id: 'stories', label: 'Stories', live: false },
  { id: 'movies', label: 'Classic Movies', live: false },
  { id: 'classics', label: 'Classic TV', live: false },
  { id: 'council', label: 'City Council', live: false },
];

export type PlayerTune = { channelId: ChannelId; mode: PlayMode; videoId: string | null };

export type ChannelSources = { news: GridVideo[]; stories?: GridVideo[]; catalog: GridCatalog };

export function channelById(id: string): ChannelDef {
  return TV_CHANNELS.find((c) => c.id === id) ?? TV_CHANNELS[0];
}

export function isChannelId(id: string): id is ChannelId {
  return TV_CHANNELS.some((c) => c.id === id);
}

export function nextChannelId(id: ChannelId, step: number): ChannelId {
  const i = TV_CHANNELS.findIndex((c) => c.id === id);
  const n = TV_CHANNELS.length;
  return TV_CHANNELS[((i < 0 ? 0 : i) + step + n * 8) % n].id;
}

export function switchChannel(_current: PlayerTune, channelId: ChannelId): PlayerTune {
  if (channelId === 'live') return { channelId: 'live', mode: 'live', videoId: null };
  // Council meetings run 1–4.5 hours, so the pill loads the latest recording on demand.
  if (channelId === 'council') return { channelId: 'council', mode: 'ondemand', videoId: null };
  return { channelId, mode: 'channel', videoId: null };
}

export function playOnDemand(current: PlayerTune, video: GridVideo): PlayerTune {
  return { channelId: current.channelId === 'live' ? 'news' : current.channelId, mode: 'ondemand', videoId: video.videoId };
}

export function backToLive(_current?: PlayerTune): PlayerTune {
  return { channelId: 'live', mode: 'live', videoId: null };
}

function hostedVideo(catalog: GridCatalog, key: string, title: string, durationSeconds: number, poster?: string): GridVideo {
  const base = catalog.mediaBaseUrl.replace(/\/$/, '');
  return { source: 'mp4', videoId: `r2:${key}`, title, durationSeconds, short: false, src: `${base}/${key}`, r2: true, href: `${base}/${key}`, ...(poster ? { poster } : {}) };
}

function playableShow(item: GridItem) {
  return item.kind === 'show' && Boolean(item.episodes?.length);
}

function playableMovie(item: GridItem) {
  return item.kind === 'movie' && Boolean(item.r2Key);
}

/** Hosted movies and classic episodes that have files. Tier 2 titles without episodes stay out. */
export function channelPlaylist(id: ChannelId, sources: ChannelSources): GridVideo[] {
  if (id === 'live') return [];
  if (id === 'news') return sources.news;
  if (id === 'stories') return sources.stories ?? [];
  if (id === 'council') return councilPlaylist();
  if (id === 'movies') {
    return sources.catalog.items.filter(playableMovie).map((item) => hostedVideo(sources.catalog, item.r2Key!, item.promoAllowed ? item.title : 'Classic movie', item.durationSeconds, item.poster));
  }
  const out: GridVideo[] = [];
  for (const item of sources.catalog.items.filter(playableShow)) {
    const showName = item.promoAllowed ? item.show.replace(/\s*\(.*$/, '') : 'Classic cartoon';
    for (const ep of item.episodes ?? []) {
      const title = item.promoAllowed ? `${showName}: ${ep.title}` : showName;
      out.push(hostedVideo(sources.catalog, ep.r2Key, title, ep.durationSeconds, ep.poster ?? item.poster));
    }
  }
  return out;
}

export function upNextInPlaylist(list: GridVideo[], currentId: string | null): GridVideo | null {
  if (!list.length) return null;
  if (!currentId) return list[0];
  const i = list.findIndex((v) => v.videoId === currentId);
  if (i < 0) return list[0];
  return list[(i + 1) % list.length];
}

export function videoInPlaylist(list: GridVideo[], videoId: string | null) {
  return list.find((v) => v.videoId === videoId) ?? null;
}
