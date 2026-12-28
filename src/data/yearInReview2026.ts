/**
 * Bastrop County 2026 Year in Review figures.
 * View counts are GA4 screenPageViews for the bare /news/<slug> path,
 * Jan. 1 through Dec. 28, 2026. Titles, dates, authors, places, and
 * images are read from the published stories at render time.
 */

export const yearInReviewPath = '/2026';

export const yearInReviewShareImage = '/images/social/bastrop-county-2026-year-in-review-og.jpg';

export const yearInReviewChecked = '2026-12-28';

/** Sitewide GA4 screenPageViews. January through October 2026 recorded none. */
export const yearInReviewTraffic = {
  november: 5302,
  december: 13053,
} as const;

export const yearInReviewLaunch = {
  octoberStories: 7,
  novemberStories: 87,
  decemberStories: 154,
} as const;

export type YearInReviewStory = {
  rank: number;
  views: number;
  users: number;
  slug: string;
};

/** The 10 most-read Bastropia stories of 2026, by GA4 views. */
export const yearInReviewTopStories: YearInReviewStory[] = [
  { rank: 1, views: 195, users: 158, slug: 'whataburger-bastrop-dec-8-opening-dec-7-ribbon-cutting-2026' },
  { rank: 2, views: 155, users: 116, slug: 'sh-71-bastrop-county-overpasses-pope-bend-bids-tucker-hill-fm-1209-dec-21-2026' },
  { rank: 3, views: 126, users: 62, slug: 'dunesday-weekend-bastrop-film-alley-showtimes-dune-avengers-doomsday-dec-18-2026' },
  { rank: 4, views: 125, users: 62, slug: 'spacex-bastrop-60m-parking-garage-amenity-hub-fm-1209-dec-20-2026' },
  { rank: 5, views: 113, users: 56, slug: 'bastrop-county-weekend-weather-dec-12-14-2026-warm-saturday-sunday-front' },
  { rank: 6, views: 105, users: 54, slug: 'fairview-cemetery-wreaths-across-america-dec-19-2026-bastrop' },
  { rank: 7, views: 104, users: 41, slug: 'bastrop-state-park-lost-pines-ccc-landmark-cabins-refectory-dec-12-2026' },
  { rank: 8, views: 101, users: 92, slug: 'texas-viking-festival-paige-dec-12-13-19-20-2026' },
  { rank: 9, views: 99, users: 35, slug: 'friday-night-bastrop-county-dec-11-2026-annie-celtic-yuletide-river-of-lights' },
  { rank: 10, views: 98, users: 87, slug: 'bastrop-county-church-christmas-events-dec-6-24-2026' },
];

export type YearInReviewDate = {
  label: string;
  detail: string;
  href: string;
};

export type YearInReviewWatch = {
  id: string;
  title: string;
  slug: string;
  related: { slug: string; label: string }[];
  summary: string;
  dates: YearInReviewDate[];
};

export const yearInReviewWatch: YearInReviewWatch[] = [
  {
    id: 'fm-1209',
    title: 'SpaceX and Boring on FM 1209',
    slug: 'spacex-bastrop-60m-parking-garage-amenity-hub-fm-1209-dec-20-2026',
    related: [
      { slug: 'spacex-starmind-satellites-bastrop-factory-fcc-solar-line-dec-22-2026', label: 'Starmind factory confirmation' },
      { slug: 'boring-company-bastrop-23-billion-valuation-remote-tunneling-hub-dec-24-2026', label: 'Boring Company tunneling hub' },
    ],
    summary:
      'SpaceX registered a $60 million parking garage and amenity hub at 858 FM 1209. The Boring Company stories from December do not list a 2027 milestone date.',
    dates: [
      {
        label: 'Jan. 1, 2027',
        detail: 'Listed construction start for the $60 million garage at 858 FM 1209. TDLR dates are preliminary owner estimates, not binding deadlines.',
        href: '/events/spacex-bastrop-south-garage-listed-start-2027-01-01',
      },
      {
        label: 'January 2027',
        detail: 'Listed completion of the earlier $20 million BAP1 garage at 888 FM 1209. Also a preliminary TDLR estimate, with no specific day.',
        href: '/news/spacex-bastrop-60m-parking-garage-amenity-hub-fm-1209-dec-20-2026',
      },
      {
        label: 'First half of 2027',
        detail: 'Singulus solar-cell production line due to be delivered to Bastrop.',
        href: '/news/spacex-starmind-satellites-bastrop-factory-fcc-solar-line-dec-22-2026',
      },
      {
        label: 'Q3 2027',
        detail: 'SpaceX target for first Starmind launches. The story lists it as a target, with none scheduled yet.',
        href: '/news/spacex-starmind-satellites-bastrop-factory-fcc-solar-line-dec-22-2026',
      },
    ],
  },
  {
    id: 'sh-71',
    title: 'SH 71 overpasses',
    slug: 'sh-71-bastrop-county-overpasses-pope-bend-bids-tucker-hill-fm-1209-dec-21-2026',
    related: [],
    summary:
      'TxDOT is taking sealed bids for the Pope Bend Road overpass, still building Tucker Hill Lane, and keeping the FM 1209 overpass on a 2030 letting track.',
    dates: [
      {
        label: 'Wednesday, Jan. 6, 2027, 1:00 p.m. CT',
        detail: 'Sealed construction bids for the $49.16 million SH 71 overpass at Pope Bend Road (CSJ 0265-03-042) are due and opened. The project has 489 working days.',
        href: '/events/sh-71-pope-bend-overpass-bids-open-2027-01-06',
      },
    ],
  },
  {
    id: 'tceq',
    title: 'TCEQ and the Cedar Creek gas plant fight',
    slug: 'bastrop-county-tceq-power-plant-registrations-dec-28-overturn-deadline-dec-27-2026',
    related: [
      { slug: 'cedar-creek-residents-seek-permit-delays-tceq-outage-pacifico-gas-plant-dec-22-2026', label: 'Cedar Creek residents and the Pacifico plant' },
      { slug: 'cedar-creek-gas-plant-tceq-outage-pause-request-gerdes-letter-dec-16-2026', label: 'Rep. Gerdes asks TCEQ to wait' },
    ],
    summary:
      'Pacifico’s Cedar Creek registration had no fixed 2027 decision date as of Dec. 27. Watch for TCEQ’s approval notice. The Jan. 22 comment grace date does not apply to Pacifico.',
    dates: [
      {
        label: 'January 2027',
        detail: 'Rep. Stan Gerdes asked TCEQ to take no final action on Pacifico until after the Legislature convenes and the new state administration takes office. That is a request, not a decision. No specific day was set.',
        href: '/news/cedar-creek-gas-plant-tceq-outage-pause-request-gerdes-letter-dec-16-2026',
      },
      {
        label: 'Friday, Jan. 22, 2027',
        detail: 'Extended close of TCEQ public comment periods that were originally set to end Nov. 30, 2026, through Jan. 21, 2027. This grace date does not apply to Pacifico’s registration.',
        href: '/events/tceq-public-comment-grace-period-closes-2027-01-22',
      },
      {
        label: 'Thursday, Feb. 11, 2027',
        detail: 'Deadline for the TCEQ Commission to act on timely motions to overturn listed registrations, including SpaceX’s Bastrop registration 185366. This is not a decision date for Pacifico.',
        href: '/events/tceq-commission-motion-to-overturn-deadline-2027-02-11',
      },
    ],
  },
  {
    id: 'jackson',
    title: 'Dock Jackson’s swearing-in',
    slug: 'dock-jackson-sworn-in-bastrop-county-judge-jan-4-2027',
    related: [],
    summary:
      'Dock Jackson takes office as Bastrop County judge on Jan. 1 and is sworn in with 11 other county officials on Jan. 4.',
    dates: [
      {
        label: 'Friday, Jan. 1, 2027',
        detail: 'Jackson’s term as county judge begins, three days before the ceremony.',
        href: '/events/dock-jackson-county-judge-term-begins-2027-01-01',
      },
      {
        label: 'Monday, Jan. 4, 2027, 9 a.m.',
        detail: 'Swearing-in at the Bastrop County Community Center, 15 American Legion Drive, Bastrop.',
        href: '/events/swearing-in-ceremony-2027-01-04',
      },
    ],
  },
];

export const yearInReviewAnswer =
  'Bastropia’s most-read stories of 2026 were all published in December, led by the Whataburger reopening on TX-71 with 195 views. In 2027, watch SpaceX and The Boring Company on FM 1209, TxDOT’s SH 71 overpass bids on Jan. 6, the TCEQ fight over the Cedar Creek gas plant, and Dock Jackson’s swearing-in as county judge on Jan. 4.';

export const yearInReviewFaqs = [
  {
    q: 'What were the most-read Bastropia stories of 2026?',
    a: 'The most-read story was Bastrop’s Whataburger reopening at 401 TX-71, with 195 views. The next were the SH 71 overpass update, Dunesday Weekend at Film Alley, and SpaceX’s $60 million FM 1209 garage plan. All 10 most-read stories were published in December 2026.',
  },
  {
    q: 'What should Bastrop County watch in 2027?',
    a: 'Watch SpaceX and The Boring Company on FM 1209, the SH 71 overpasses, TCEQ’s handling of the Cedar Creek gas plant, and Dock Jackson’s swearing-in as county judge. The next dated steps on the calendar are Jackson’s term starting Jan. 1, the swearing-in on Jan. 4 at 9 a.m., and TxDOT opening Pope Bend overpass bids on Jan. 6 at 1:00 p.m. CT.',
  },
];
