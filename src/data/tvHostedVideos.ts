/**
 * Bastropia-made videos that are hosted on the site (public/media) and are NOT
 * on the YouTube channel. Bastropia TV plays them as HTML5 video next to the
 * YouTube uploads. Daily MP4s that are also on YouTube are left out on purpose.
 * Add a row by hand when a new public/media MP4 has no YouTube upload.
 *
 * `durationSeconds` is the real file length; the schedule depends on it.
 * Full editions are 16:9; Shorts are vertical (the player letterboxes them).
 */
export type TvHostedVideo = {
  /** File name inside public/media. */
  file: string;
  /** Edition date, Central Time (YYYY-MM-DD). */
  date: string;
  short: boolean;
  title: string;
  durationSeconds: number;
  /** Poster image path, only when one exists. */
  poster?: string;
};

export const TV_HOSTED_VIDEOS: TvHostedVideo[] = [
  { file: 'bastropia-daily-2026-11-18-short.mp4', date: '2026-11-18', short: true, title: 'Bastropia Daily in 30 seconds | Nov. 18, 2026', durationSeconds: 32 },
  { file: 'bastropia-daily-2026-11-29-short.mp4', date: '2026-11-29', short: true, title: 'Bastropia Daily in 30 seconds | Nov. 29, 2026', durationSeconds: 31 },
  { file: 'bastropia-daily-2026-11-30.mp4', date: '2026-11-30', short: false, title: 'Bastropia Daily | Monday, Nov. 30, 2026', durationSeconds: 84, poster: '/media/bastropia-daily-2026-11-30-poster.jpg' },
  { file: 'bastropia-daily-2026-11-30-short.mp4', date: '2026-11-30', short: true, title: 'Bastropia Daily in 30 seconds | Nov. 30, 2026', durationSeconds: 20 },
  { file: 'bastropia-daily-2026-12-01.mp4', date: '2026-12-01', short: false, title: 'Bastropia Daily | Tuesday, Dec. 1, 2026', durationSeconds: 108, poster: '/media/bastropia-daily-2026-12-01-poster.jpg' },
  { file: 'bastropia-daily-2026-12-01-short.mp4', date: '2026-12-01', short: true, title: 'Bastropia Daily in 30 seconds | Dec. 1, 2026', durationSeconds: 26 },
  { file: 'bastropia-daily-2026-12-03-short.mp4', date: '2026-12-03', short: true, title: 'Bastropia Daily in 30 seconds | Dec. 3, 2026', durationSeconds: 31 },
  { file: 'bastropia-daily-2026-12-05.mp4', date: '2026-12-05', short: false, title: 'Bastropia Daily | Saturday, Dec. 5, 2026', durationSeconds: 119, poster: '/media/bastropia-daily-2026-12-05-poster.jpg' },
  { file: 'bastropia-daily-2026-12-05-short.mp4', date: '2026-12-05', short: true, title: 'Bastropia Daily in 30 seconds | Dec. 5, 2026', durationSeconds: 26 },
  { file: 'bastropia-daily-2026-12-08-short.mp4', date: '2026-12-08', short: true, title: 'Bastropia Daily in 30 seconds | Dec. 8, 2026', durationSeconds: 31 },
  { file: 'bastropia-daily-2026-12-12.mp4', date: '2026-12-12', short: false, title: 'Bastropia Daily | Saturday, Dec. 12, 2026', durationSeconds: 118, poster: '/media/bastropia-daily-2026-12-12-poster.jpg' },
  { file: 'bastropia-daily-2026-12-12-short.mp4', date: '2026-12-12', short: true, title: 'Bastropia Daily in 30 seconds | Dec. 12, 2026', durationSeconds: 32 },
  { file: 'bastropia-daily-2026-12-13.mp4', date: '2026-12-13', short: false, title: 'Bastropia Daily | Sunday, Dec. 13, 2026', durationSeconds: 104, poster: '/media/bastropia-daily-2026-12-13-poster.jpg' },
  { file: 'bastropia-daily-2026-12-13-short.mp4', date: '2026-12-13', short: true, title: 'Bastropia Daily in 30 seconds | Dec. 13, 2026', durationSeconds: 31 },
];
