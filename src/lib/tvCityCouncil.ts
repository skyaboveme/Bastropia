/**
 * Official City Council recordings for the /tv City Council channel.
 * Playback is on demand only: these meetings stay out of the 24/7 live loop.
 */
import councilFile from '../data/tv-city-council.json' with { type: 'json' };
import type { GridVideo } from './tvGrid.ts';
import { formatClock } from './tvSchedule.ts';

export const CITY_COUNCIL_FILTERS = ['all', 'Bastrop', 'Elgin', 'Smithville'] as const;
export type CityCouncilFilter = (typeof CITY_COUNCIL_FILTERS)[number];
export type CityCouncilCity = Exclude<CityCouncilFilter, 'all'>;

export type CityCouncilCitySource = {
  city: CityCouncilCity;
  channelName: string;
  handle: string;
  channelId: string;
  channelUrl: string;
  sourceLabel: string;
};

export type CityCouncilRecording = {
  city: CityCouncilCity;
  title: string;
  meetingDate: string;
  uploaded: string;
  durationSeconds: number;
  youtubeId: string;
  watchUrl: string;
};

export type CityCouncilVideo = GridVideo & {
  city: CityCouncilCity;
  meetingDate: string;
  sourceLabel: string;
  channelUrl: string;
};

type CouncilFile = {
  generatedAt: string;
  cities: (CityCouncilCitySource & { recordings: CityCouncilRecording[] })[];
};

const FILE = councilFile as CouncilFile;

export const CITY_COUNCIL_CITIES: CityCouncilCitySource[] = FILE.cities.map(({ recordings: _recordings, ...city }) => city);

export const CITY_COUNCIL_RECORDINGS: CityCouncilRecording[] = FILE.cities.flatMap((city) => city.recordings);

const CITY_BY_NAME = new Map(CITY_COUNCIL_CITIES.map((city) => [city.city, city]));

export function isCityCouncilFilter(value: string): value is CityCouncilFilter {
  return (CITY_COUNCIL_FILTERS as readonly string[]).includes(value);
}

export function cityCouncilSource(city: CityCouncilCity): CityCouncilCitySource {
  return CITY_BY_NAME.get(city)!;
}

export function youtubeThumb(videoId: string) {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export function formatMeetingDate(isoDate: string) {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatCouncilDuration(seconds: number | undefined) {
  if (!seconds || seconds <= 0) return '';
  return formatClock(seconds);
}

export function toCouncilVideo(recording: CityCouncilRecording): CityCouncilVideo {
  const source = cityCouncilSource(recording.city);
  return {
    source: 'youtube',
    videoId: recording.youtubeId,
    title: recording.title,
    durationSeconds: recording.durationSeconds,
    href: recording.watchUrl,
    poster: youtubeThumb(recording.youtubeId),
    city: recording.city,
    meetingDate: recording.meetingDate,
    sourceLabel: source.sourceLabel,
    channelUrl: source.channelUrl,
  };
}

/** Newest meeting first. Ties keep the source file order. */
export function sortCouncilRecordings(list: CityCouncilRecording[]) {
  return [...list].sort((a, b) => b.meetingDate.localeCompare(a.meetingDate) || b.uploaded.localeCompare(a.uploaded));
}

export function filterCouncilRecordings(city: CityCouncilFilter = 'all', recordings = CITY_COUNCIL_RECORDINGS) {
  const filtered = city === 'all' ? recordings : recordings.filter((row) => row.city === city);
  return sortCouncilRecordings(filtered);
}

export function councilPlaylist(city: CityCouncilFilter = 'all'): CityCouncilVideo[] {
  return filterCouncilRecordings(city).map(toCouncilVideo);
}

export function latestCouncilRecording(city: CityCouncilFilter = 'all') {
  return councilPlaylist(city)[0] ?? null;
}

export function councilVideoIds(recordings = CITY_COUNCIL_RECORDINGS) {
  return new Set(recordings.map((row) => row.youtubeId));
}
