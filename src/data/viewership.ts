/** Public audience figures. Update this file when the next snapshot is ready. */
export type ViewershipStat = {
  value: string;
  label: string;
};

export type ViewershipGroup = {
  name: string;
  period: string;
  stats: ViewershipStat[];
};

export const analyticsGroups: ViewershipGroup[] = [
  {
    name: 'Google Analytics',
    period: 'All time, since Nov. 4, 2026, Google Analytics',
    stats: [
      { value: '9,501', label: 'page views' },
      { value: '5,092', label: 'sessions' },
      { value: '4,499', label: 'users' },
      { value: '26,530', label: 'events' },
    ],
  },
  {
    name: 'Google Analytics',
    period: 'Last 30 days, through Dec. 8, 2026, Google Analytics',
    stats: [
      { value: '9,290', label: 'page views' },
      { value: '5,026', label: 'sessions' },
      { value: '4,455', label: 'users' },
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

export const viewershipGroups: ViewershipGroup[] = [
  {
    name: 'Website',
    period: 'Last 30 days, Nov. 8 to Dec. 8, 2026, Google Analytics',
    stats: [
      { value: '1,104', label: 'engaged visits' },
      { value: '795', label: 'visitors from Texas (1,320 visits)' },
      { value: 'About 285', label: 'visitors from Bastrop County towns' },
    ],
  },
  {
    name: 'Newsletter',
    period: 'Kit, as of Dec. 8, 2026',
    stats: [
      { value: '320', label: 'active subscribers' },
      { value: '44.9%', label: 'open rate on the Dec. 8 email' },
    ],
  },
  {
    name: 'Facebook Page "Bastropia"',
    period: 'Nov. 9 to Dec. 8, 2026',
    stats: [
      { value: '9,459', label: 'impressions' },
      { value: '847', label: 'link clicks' },
      { value: '196', label: 'posts' },
      { value: '107', label: 'reactions' },
      { value: '22', label: 'shares' },
    ],
  },
  {
    name: 'YouTube @Bastropia',
    period: 'Since the channel started Nov. 10, 2026, YouTube Studio',
    stats: [
      { value: '556', label: 'total views' },
      { value: '5.4 hours', label: 'watch time' },
      { value: '47', label: 'videos' },
      { value: '18', label: 'subscribers' },
    ],
  },
  {
    name: 'Instagram @bastropiatx',
    period: 'Nov. 9 to Dec. 8, 2026',
    stats: [
      { value: '175', label: 'views' },
      { value: '58', label: 'posts' },
    ],
  },
];
