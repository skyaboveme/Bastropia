/** Fallback audience figures when live Google Analytics is unavailable. Update this file when the next snapshot is ready. */
export type ViewershipStat = {
  value: string;
  label: string;
};

export type ViewershipJoin = {
  href: string;
  label: string;
};

export type ViewershipGroup = {
  name: string;
  period: string;
  note?: string;
  stats: ViewershipStat[];
  join?: ViewershipJoin;
};

export type ViewershipBar = {
  label: string;
  value: number;
  href?: string;
  detail?: string;
};

export type ViewershipBars = {
  name: string;
  period: string;
  unit: string;
  rows: ViewershipBar[];
};

export const analyticsGroups: ViewershipGroup[] = [
  {
    name: 'Google Analytics',
    period: 'All time, Nov. 4, 2026 through Dec. 20, 2026, Google Analytics',
    stats: [
      { value: '13,529', label: 'page views' },
      { value: '6,750', label: 'sessions' },
      { value: '5,927', label: 'users' },
      { value: '34,924', label: 'events' },
    ],
  },
  {
    name: 'Google Analytics',
    period: 'Last 30 days, through Dec. 19, 2026, Google Analytics',
    stats: [
      { value: '11,080', label: 'page views' },
      { value: '5,955', label: 'sessions' },
      { value: '5,304', label: 'users' },
      { value: '1,589', label: 'engaged sessions' },
    ],
  },
];

/** Counts from BastropCountyCalendar.com, not visitor analytics. */
export const calendarGroup: ViewershipGroup = {
  name: 'Bastrop County Calendar',
  period: 'As of Dec. 20, 2026, BastropCountyCalendar.com',
  stats: [
    { value: '414', label: 'upcoming events' },
    { value: '79', label: 'events this weekend, Dec. 18–20' },
    { value: '166', label: 'venue pages' },
  ],
};

export const trafficSources: ViewershipBars = {
  name: 'Where visits come from',
  period: 'Sessions in the last 30 days, through Dec. 19, 2026, Google Analytics',
  unit: 'sessions',
  rows: [
    { label: 'Direct', value: 3963 },
    { label: 'Organic Social', value: 752 },
    { label: 'Email', value: 745 },
    { label: 'Paid Social', value: 235 },
    { label: 'Organic Search', value: 145 },
    { label: 'AI Assistant', value: 81 },
    { label: 'Unassigned', value: 52 },
    { label: 'Referral', value: 35 },
    { label: 'Paid Search', value: 5 },
    { label: 'Organic Video', value: 1 },
  ],
};

export const topPages: ViewershipBars = {
  name: 'Most-viewed pages',
  period: 'Page views in the last 30 days, through Dec. 19, 2026, Google Analytics',
  unit: 'page views',
  rows: [
    { label: 'Bastrop County Events Calendar', value: 2408, href: '/events', detail: '/events' },
    { label: 'Homepage', value: 1849, href: '/', detail: '/' },
    { label: 'Find a local business', value: 908, href: '/directory', detail: '/directory' },
    {
      label: 'Bastrop’s Whataburger Comeback',
      value: 193,
      href: '/news/whataburger-bastrop-dec-8-opening-dec-7-ribbon-cutting-2026',
      detail: '/news/whataburger-bastrop-dec-8-opening-dec-7-ribbon-cutting-2026',
    },
    { label: 'News', value: 188, href: '/news', detail: '/news' },
    { label: 'Weather', value: 137, href: '/weather', detail: '/weather' },
    { label: 'Bastrop County jobs', value: 126, href: '/jobs', detail: '/jobs' },
    {
      label: 'Bastrop County weekend weather, Dec. 12–14',
      value: 113,
      href: '/news/bastrop-county-weekend-weather-dec-12-14-2026-warm-saturday-sunday-front',
      detail: '/news/bastrop-county-weekend-weather-dec-12-14-2026-warm-saturday-sunday-front',
    },
  ],
};

export const viewershipGroups: ViewershipGroup[] = [
  {
    name: 'Website',
    period: 'Last 30 days, through Dec. 19, 2026, Google Analytics',
    stats: [
      { value: '1,589', label: 'engaged sessions' },
      { value: '794', label: 'visitors from Texas (1,369 visits)' },
      {
        value: 'About 210',
        label: 'visitors from Bastrop, Smithville, Elgin, Cedar Creek, and Camp Swift',
      },
    ],
  },
  {
    name: 'Newsletter',
    period: 'Kit, as of Dec. 20, 2026. Open and click rates are for the Dec. 20 email.',
    stats: [
      { value: '448', label: 'subscribers' },
      { value: '30.97%', label: 'open rate on the Dec. 20 email' },
      { value: '140', label: 'opens from 452 recipients' },
      { value: '10.18%', label: 'click rate on the Dec. 20 email' },
    ],
    join: {
      href: 'https://bastropia.com/newsletter',
      label: 'Join the newsletter',
    },
  },
  {
    name: 'Facebook Page "Bastropia"',
    period:
      'Followers as of Dec. 23, 2026, public page. Last 30 days, Nov. 23 to Dec. 22, 2026, Meta Business Suite. Meta now reports Views and Viewers instead of impressions and reach.',
    note: 'Last 28 days, Nov. 25 to Dec. 22: 41,950 views, of which 33,925 were organic and 8,025 came from ads. The page published 208 pieces of content in that window: 115 photos, 60 reels, 21 stories, 11 text posts, and 1 link. Posts published Nov. 24 to Dec. 21 (186 posts) had 351 reactions, 74 shares, and 62 comments.',
    stats: [
      { value: '234', label: 'followers, as of Dec. 23, 2026' },
      { value: '44.9K', label: 'views, last 30 days' },
      { value: '19,618', label: 'viewers, last 30 days' },
      { value: '469', label: 'link clicks, last 30 days' },
      { value: '505', label: 'content interactions, last 30 days' },
      { value: '161', label: 'follows, last 30 days' },
    ],
    join: {
      href: 'https://www.facebook.com/bastropia',
      label: 'Follow on Facebook',
    },
  },
  {
    name: 'YouTube @Bastropia',
    period:
      'Public channel page as of Dec. 23, 2026. Lifetime views and watch time from YouTube Studio, Nov. 10 to Dec. 22, 2026. Studio shows lifetime views rounded.',
    note: 'Last 28 days, Nov. 25 to Dec. 22: 1.7K views and 10.8 hours of watch time.',
    stats: [
      { value: '24', label: 'subscribers, as of Dec. 23, 2026' },
      { value: '78', label: 'videos, as of Dec. 23, 2026' },
      { value: '1.8K', label: 'lifetime views, about 1,800, Nov. 10 to Dec. 22' },
      { value: '12.7 hours', label: 'watch time, Nov. 10 to Dec. 22' },
    ],
    join: {
      href: 'https://www.youtube.com/@Bastropia?sub_confirmation=1',
      label: 'Subscribe on YouTube',
    },
  },
];
