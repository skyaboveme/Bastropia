export const comingCategories = ['restaurant', 'retail', 'construction', 'other'] as const;
export const comingStatuses = ['announced', 'under construction', 'opening soon', 'open now', 'reopened'] as const;

export type ComingCategory = (typeof comingCategories)[number];
export type ComingStatus = (typeof comingStatuses)[number];

export type ComingItem = {
  name: string;
  category: ComingCategory;
  town: string;
  area: string;
  status: ComingStatus;
  /** Expected opening or the date it opened, as reported. */
  when: string;
  summary: string;
  sourceUrl: string;
  /** ISO date of the Bastropia story this row was taken from. */
  updated: string;
  story: string;
  /** Open long enough to leave the upcoming list. The tracker keeps it under Already open. */
  archive?: boolean;
};

/**
 * Only rows that a Bastropia story already reported.
 * Newest `updated` first. Do not add a place that is not in a story.
 */
export const comingItems: ComingItem[] = [
  {
    name: 'National Bank & Trust',
    category: 'other',
    town: 'Bastrop',
    area: '809 Sam Houston Dr., Market at the Colony',
    status: 'under construction',
    when: 'Reports range from late April to late June 2027',
    summary: 'First Bastrop branch broke ground Nov. 5, 2026. The opening date is not settled.',
    sourceUrl: '/news/national-bank-trust-bastrop-branch-809-sam-houston-dr-opening-2027',
    updated: '2026-12-04',
    story: '/news/national-bank-trust-bastrop-branch-809-sam-houston-dr-opening-2027',
  },
  {
    name: 'Whataburger',
    category: 'restaurant',
    town: 'Bastrop',
    area: '401 TX-71',
    status: 'open now',
    when: 'Reopened Tuesday, December 8, 2026, at 11 a.m.',
    summary: 'The rebuilt SH 71 restaurant reopened to the public that morning. The Chamber ribbon cutting was Dec. 7.',
    sourceUrl: 'https://locations.whataburger.com/tx/bastrop/401-tx-71.html',
    updated: '2026-12-03',
    story: '/news/whataburger-bastrop-dec-8-opening-dec-7-ribbon-cutting-2026',
    archive: true,
  },
  {
    name: 'Bastrop Opera House annex',
    category: 'construction',
    town: 'Bastrop',
    area: 'Bastrop Opera House',
    status: 'open now',
    when: 'Expansion finished in October 2026',
    summary: 'A $1.2 million annex added 5,500 square feet. The first show in the new space opened Oct. 9.',
    sourceUrl: '/news/bastrop-opera-house-annex-1-2-million-expansion-youth-academy-adult-classes',
    updated: '2026-12-01',
    story: '/news/bastrop-opera-house-annex-1-2-million-expansion-youth-academy-adult-classes',
    archive: true,
  },
  {
    name: "Dick's Sporting Goods",
    category: 'retail',
    town: 'Bastrop',
    area: 'Burleson Crossing East, SH 71 and Edward Burleson Lane',
    status: 'announced',
    when: 'Work expected through Dec. 31, 2027',
    summary: 'An $11 million, 55,000-square-foot store is planned. No opening day is set.',
    sourceUrl: '/news/bastrop-business-updates-burlington-dicks-taco-casa',
    updated: '2026-11-16',
    story: '/news/bastrop-business-updates-burlington-dicks-taco-casa',
  },
  {
    name: 'Burlington',
    category: 'retail',
    town: 'Bastrop',
    area: 'Burleson Crossing East, 655 SH 71 W.',
    status: 'announced',
    when: 'Construction listed through Sept. 1, 2027',
    summary: 'State papers describe a $3.3 million, 22,520-square-foot store. A filing date is not an opening date.',
    sourceUrl: 'https://www.bastropedc.org/media-center/news/p/item/70182/burlington-plans-33m-store-in-burleson-crossing-east',
    updated: '2026-11-16',
    story: '/news/burlington-burleson-crossing',
  },
  {
    name: 'Taco Casa',
    category: 'restaurant',
    town: 'Bastrop',
    area: '1502 Chestnut St., near Film Alley',
    status: 'announced',
    when: 'No opening date announced',
    summary: 'The chain’s site lists a Bastrop stop. It would be the first in the county if it opens.',
    sourceUrl: 'https://www.bastropedc.org/media-center/news/p/item/70011/taco-casa-plans-bastrop-debut',
    updated: '2026-11-16',
    story: '/news/taco-casa-chestnut',
  },
  {
    name: 'Fore Fun Saloon',
    category: 'other',
    town: 'Bastrop',
    area: '834 SH 71 W.',
    status: 'opening soon',
    when: 'Late 2026',
    summary: 'A private club with free membership, mini golf, live music, and beer, in the former Back 9 Bar.',
    sourceUrl: '/news/bastrop-business-updates-burlington-dicks-taco-casa',
    updated: '2026-11-16',
    story: '/news/bastrop-business-updates-burlington-dicks-taco-casa',
  },
  {
    name: 'Mr. Brew',
    category: 'restaurant',
    town: 'Bastrop',
    area: '49 Loop 150 W.',
    status: 'open now',
    when: 'Opened Oct. 12, 2026',
    summary: 'Coffee, breakfast, and tacos in the former Coffee Dog Roastery space.',
    sourceUrl: '/news/bastrop-business-updates-burlington-dicks-taco-casa',
    updated: '2026-11-16',
    story: '/news/bastrop-business-updates-burlington-dicks-taco-casa',
    archive: true,
  },
  {
    name: "Lupita's Kitchen Bar & Grill",
    category: 'restaurant',
    town: 'Cedar Creek',
    area: '887 SH 21 W.',
    status: 'open now',
    when: 'Opened Sept. 20, 2026',
    summary: 'Second location of the family Mexican restaurant, in the former Leo’s Italian Grill.',
    sourceUrl: '/news/bastrop-business-updates-burlington-dicks-taco-casa',
    updated: '2026-11-16',
    story: '/news/bastrop-business-updates-burlington-dicks-taco-casa',
    archive: true,
  },
  {
    name: 'Magnolia Row Boutique',
    category: 'retail',
    town: 'Bastrop',
    area: '1003 Main St.',
    status: 'open now',
    when: 'Opened Sept. 5, 2026',
    summary: 'Apparel, jewelry, and gifts in the historic Luck Drug Store building.',
    sourceUrl: '/news/bastrop-business-updates-burlington-dicks-taco-casa',
    updated: '2026-11-16',
    story: '/news/bastrop-business-updates-burlington-dicks-taco-casa',
    archive: true,
  },
  {
    name: 'HTeaO',
    category: 'restaurant',
    town: 'Bastrop',
    area: '532 SH 71 W., The Grove',
    status: 'under construction',
    when: 'Late spring 2027',
    summary: 'Construction is underway. The opening slipped from 2026 to late spring 2027.',
    sourceUrl: '/news/hteao-bastrop-opening-spring-2027',
    updated: '2026-11-15',
    story: '/news/hteao-bastrop-opening-spring-2027',
  },
  {
    name: 'Buffalo Wild Wings',
    category: 'restaurant',
    town: 'Bastrop',
    area: 'Sendero, SH 71',
    status: 'announced',
    when: 'Construction listed Dec. 7, 2026 through Jan. 29, 2027',
    summary: 'A $250,000 renovation of a 4,659-square-foot space. No public opening day is posted.',
    sourceUrl: '/news/buffalo-wild-wings-sendero',
    updated: '2026-11-05',
    story: '/news/buffalo-wild-wings-sendero',
  },
  {
    name: "Doug's Boys Pig & Loaf",
    category: 'restaurant',
    town: 'Bastrop',
    area: '1148 SH 21',
    status: 'open now',
    when: 'Opened Aug. 29, 2026',
    summary: 'Sandwich-first barbecue, plus catering.',
    sourceUrl: '/news/bastrop-business-updates-burlington-dicks-taco-casa',
    updated: '2026-11-16',
    story: '/news/bastrop-business-updates-burlington-dicks-taco-casa',
    archive: true,
  },
  {
    name: 'Si Baby-Q',
    category: 'restaurant',
    town: 'Bastrop',
    area: '865 FM 1209',
    status: 'open now',
    when: 'Opened Aug. 7, 2026',
    summary: 'Tex-Mex-style barbecue.',
    sourceUrl: '/news/bastrop-business-updates-burlington-dicks-taco-casa',
    updated: '2026-11-16',
    story: '/news/bastrop-business-updates-burlington-dicks-taco-casa',
    archive: true,
  },
];

export function comingByNewest(items: ComingItem[] = comingItems) {
  return [...items].sort((a, b) => b.updated.localeCompare(a.updated) || a.name.localeCompare(b.name));
}

export function comingIsOpen(item: ComingItem) {
  return item.status === 'open now' || item.status === 'reopened';
}

export function comingUpcoming(items: ComingItem[] = comingItems) {
  return comingByNewest(items.filter((item) => !item.archive && !comingIsOpen(item)));
}

export function comingOpened(items: ComingItem[] = comingItems) {
  return comingByNewest(items.filter((item) => item.archive || comingIsOpen(item)));
}

const categoryLabel: Record<ComingCategory, string> = {
  restaurant: 'Restaurant',
  retail: 'Retail',
  construction: 'Construction',
  other: 'Other',
};

const statusLabel: Record<ComingStatus, string> = {
  announced: 'Announced',
  'under construction': 'Under construction',
  'opening soon': 'Opening soon',
  'open now': 'Open now',
  reopened: 'Reopened',
};

export function comingCategoryLabel(value: ComingCategory) {
  return categoryLabel[value];
}

export function comingStatusLabel(value: ComingStatus) {
  return statusLabel[value];
}
