export const placements = [
  {
    id: 'front-banner',
    name: 'Front page sponsor',
    page: 'Front page',
    where: 'After the daily video',
    detail: 'Shown large, before the lead story. One sponsor for the month, or a short rotation if two reserve it.',
    rate: 60,
    unit: 'month',
  },
  {
    id: 'news-banner',
    name: 'News sponsor',
    page: 'News',
    where: 'After the daily video, before the headlines',
    detail: 'Shown large. One sponsor for the month, or a short rotation if two reserve it.',
    rate: 60,
    unit: 'month',
  },
  {
    id: 'scores-banner',
    name: 'Scores sponsor',
    page: 'Scores',
    where: 'After the local scoreboard, before the college scores',
    detail: 'Shown large on the Friday night scoreboard. One sponsor for the month, or a short rotation if two reserve it.',
    rate: 60,
    unit: 'month',
  },
  {
    id: 'event-banner',
    name: 'Events sponsor',
    page: 'Events',
    where: 'After the first five listings',
    detail: 'Shown large. One sponsor for the month, or a short rotation if two reserve it.',
    rate: 60,
    unit: 'month',
  },
  {
    id: 'weather-banner',
    name: 'Weather sponsor',
    page: 'Weather',
    where: 'After the current conditions, before the seven-day forecast',
    detail: 'Shown large. One sponsor for the month, or a short rotation if two reserve it.',
    rate: 60,
    unit: 'month',
  },
  {
    id: 'weekend-banner',
    name: 'Weekend sponsor',
    page: 'This weekend',
    where: 'After the first five weekend listings',
    detail: 'Shown large. One page-sponsor checkout covers every page, including this one. Name the page on the form.',
    rate: 60,
    unit: 'month',
  },
  {
    id: 'home-banner',
    name: 'Run of Site banner',
    page: 'Section pages',
    where: 'In the body of the section pages',
    detail: 'A short strip after the opening on the front page, weather, scores, news, events, this weekend, videos, government, social, the directory, and development. It is not under the title. It rotates, and it stays off search, the advertise page, the burn ban, thanks, and the forms.',
    rate: 60,
    unit: 'month',
  },
  {
    id: 'anchor',
    name: 'Anchor mention',
    page: "That day's news",
    where: 'In the day’s news',
    detail: 'A mention in that day’s news.',
    rate: 55,
    unit: 'day',
  },
  {
    id: 'directory-category',
    name: 'Directory category banner',
    page: 'Directory',
    where: 'Top banner on a directory category view',
    detail: 'Top banner on a directory category view.',
    rate: 40,
    unit: 'month',
  },
  {
    id: 'directory-town',
    name: 'Directory town banner',
    page: 'Directory',
    where: 'Top banner on a directory town view',
    detail: 'Top banner on a directory town view.',
    rate: 40,
    unit: 'month',
  },
] as const;

export type PlacementId = (typeof placements)[number]['id'];

export const listingTiers = [
  {
    id: 'community',
    name: 'Community',
    price: 0,
    days: 0,
    summary: 'Free for gatherings, nonprofits, churches, schools, and civic groups.',
    perks: [
      'Title, time, place, and a description',
      'Reviewed before it is published',
      'Shows on the day it happens and in search',
    ],
  },
  {
    id: 'spotlight',
    name: 'Spotlight',
    price: 19.95,
    days: 30,
    summary: 'A stronger card when the usual listing is too easy to miss.',
    perks: [
      'Highlighted card for 30 days',
      'Sorts above community listings',
      'Included on This Weekend when the date falls there',
    ],
  },
  {
    id: 'featured',
    name: 'Featured',
    price: 45,
    days: 30,
    summary: 'Homepage space for fundraisers, festivals, and ticketed nights.',
    perks: [
      'Featured on the homepage for 30 days',
      'Pinned near the top of its day',
      'Included in the weekend roundup',
    ],
  },
  {
    id: 'lost-pines',
    name: 'Lost Pines',
    price: 75,
    days: 30,
    summary: 'The county-wide push for events that fill a street or a park.',
    perks: [
      'Hero treatment on the homepage for 30 days',
      'Pinned to the top of its day',
      'A banner in the events area',
      'We advertise your event or business on the Bastropia Facebook page.',
      'Weekend sponsor treatment while it is coming up',
    ],
  },
] as const;

export type ListingTierId = (typeof listingTiers)[number]['id'];

export function placementById(id: string) {
  return placements.find((item) => item.id === id);
}

export function tierById(id: string) {
  return listingTiers.find((item) => item.id === id);
}

export function listingTierTerm(tier: { id: string; days: number }) {
  if (tier.id === 'lost-pines') return 'month';
  return `${tier.days} days`;
}
