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
    period: 'All time, Nov. 4, 2026 through Jan. 1, 2027, Google Analytics. As of Jan. 1, 2027, 9:04 a.m. CT.',
    stats: [
      { value: '21,340', label: 'page views' },
      { value: '11,983', label: 'sessions' },
      { value: '10,843', label: 'users' },
      { value: '55,514', label: 'events' },
    ],
  },
  {
    name: 'Google Analytics',
    period: 'Last 30 days, Dec. 2, 2026 through Dec. 31, 2026, Google Analytics',
    stats: [
      { value: '15,337', label: 'page views' },
      { value: '9,298', label: 'sessions' },
      { value: '8,636', label: 'users' },
      { value: '2,075', label: 'engaged sessions' },
    ],
  },
];

/** Counts from BastropCountyCalendar.com, not visitor analytics. */
export const calendarGroup: ViewershipGroup = {
  name: 'Bastrop County Calendar',
  period: 'As of Jan. 1, 2027, BastropCountyCalendar.com',
  stats: [
    { value: '427', label: 'upcoming events' },
    { value: '51', label: 'events this weekend, Jan. 1–3' },
    { value: '176', label: 'venue pages' },
  ],
};

export const trafficSources: ViewershipBars = {
  name: 'Where visits come from',
  period: 'Sessions in the last 30 days, Dec. 2, 2026 through Dec. 31, 2026, Google Analytics',
  unit: 'sessions',
  rows: [
    { label: 'Direct', value: 6268 },
    { label: 'Email', value: 1266 },
    { label: 'Organic Social', value: 1114 },
    { label: 'Paid Social', value: 280 },
    { label: 'AI Assistant', value: 136 },
    { label: 'Organic Search', value: 132 },
    { label: 'Unassigned', value: 64 },
    { label: 'Referral', value: 36 },
    { label: 'Paid Search', value: 6 },
    { label: 'Organic Video', value: 1 },
  ],
};

export const topPages: ViewershipBars = {
  name: 'Most-viewed pages',
  period: 'Page views in the last 30 days, Dec. 2, 2026 through Dec. 31, 2026, Google Analytics',
  unit: 'page views',
  rows: [
    { label: 'Homepage', value: 1744, href: '/', detail: '/' },
    { label: 'Bastrop County Events Calendar', value: 1488, href: '/events', detail: '/events' },
    { label: 'Fundraiser for 18-month-old Cole Gregory after crash that killed his mother and twin brother', value: 244, href: '/news/cole-gregory-fundraiser-crash-mother-twin-brother-dec-2026', detail: '/news/cole-gregory-fundraiser-crash-mother-twin-brother-dec-2026' },
    { label: 'News', value: 222, href: '/news', detail: '/news' },
    { label: 'Find a local business', value: 216, href: '/directory', detail: '/directory' },
    { label: 'Bastrop’s Whataburger is open at 401 TX-71 after reopening Dec. 8', value: 195, href: '/news/whataburger-bastrop-dec-8-opening-dec-7-ribbon-cutting-2026', detail: '/news/whataburger-bastrop-dec-8-opening-dec-7-ribbon-cutting-2026' },
    { label: 'Newsletter', value: 174, href: '/newsletter', detail: '/newsletter' },
    { label: 'SH 71\'s last traffic lights in Bastrop County: Pope Bend bids open Jan. 6, Tucker Hill beams go up, and FM 1209 waits until 2030', value: 168, href: '/news/sh-71-bastrop-county-overpasses-pope-bend-bids-tucker-hill-fm-1209-dec-21-2026', detail: '/news/sh-71-bastrop-county-overpasses-pope-bend-bids-tucker-hill-fm-1209-dec-21-2026' },
  ],
};

export const viewershipGroups: ViewershipGroup[] = [
  {
    name: 'Website',
    period: 'Last 30 days, Dec. 2, 2026 through Dec. 31, 2026, Google Analytics',
    stats: [
      { value: '2,075', label: 'engaged sessions' },
      { value: '3,383', label: 'visitors from Texas (4,012 visits)' },
      {
        value: '319',
        label: 'visitors from Bastrop, Smithville, Elgin, Cedar Creek, and Camp Swift',
      },
    ],
  },
  {
    name: 'Newsletter',
    period: 'Kit, as of Jan. 1, 2027, 9:04 a.m. CT. Open and click rates are for the Jan. 1 email.',
    stats: [
      { value: '480', label: 'subscribers' },
      { value: '19.38%', label: 'open rate on the Jan. 1 email' },
      { value: '93', label: 'opens from 480 recipients' },
      { value: '6.88%', label: 'click rate on the Jan. 1 email' },
    ],
    join: {
      href: 'https://bastropia.com/newsletter',
      label: 'Join the newsletter',
    },
  },
  {
    name: 'Facebook Page "Bastropia"',
    period:
      'Followers as of Jan. 1, 2027, public page. Last 30 days, Dec. 2 to Dec. 31, 2026, Meta Business Suite. Meta now reports Views and Viewers instead of impressions and reach.',
    note: 'Last 28 days, Dec. 4 to Dec. 31: 108,971 views, of which 96,482 were organic and 12,489 came from ads.',
    stats: [
      { value: '394', label: 'followers, as of Jan. 1, 2027' },
      { value: '109.8K', label: 'views, last 30 days' },
      { value: '58,618', label: 'viewers, last 30 days' },
      { value: '871', label: 'link clicks, last 30 days' },
      { value: '1.3K', label: 'content interactions, last 30 days' },
      { value: '334', label: 'follows, last 30 days' },
    ],
    join: {
      href: 'https://www.facebook.com/bastropia',
      label: 'Follow on Facebook',
    },
  },
  {
    name: 'YouTube @Bastropia',
    period:
      'Public channel page as of Jan. 1, 2027. Lifetime views and watch time from YouTube Studio, Nov. 10 to Dec. 31, 2026. Studio shows lifetime views rounded.',
    note: 'Last 28 days, Dec. 4 to Dec. 31: 2.4K views and 12.8 hours of watch time.',
    stats: [
      { value: '26', label: 'subscribers, as of Jan. 1, 2027' },
      { value: '102', label: 'videos, as of Jan. 1, 2027' },
      { value: '2.7K', label: 'lifetime views, about 2,700, Nov. 10 to Dec. 31' },
      { value: '16.5 hours', label: 'watch time, Nov. 10 to Dec. 31' },
    ],
    join: {
      href: 'https://www.youtube.com/@Bastropia?sub_confirmation=1',
      label: 'Subscribe on YouTube',
    },
  },
];
