/** Acreage figures for the Dec. 14 Southwest Stallion Station feature. */

export type ParkGroup =
  | 'county'
  | 'county-total'
  | 'proposed'
  | 'ranch'
  | 'ranch-total'
  | 'other-public'
  | 'travis';

export type ParkBar = {
  label: string;
  acres: number;
  group: ParkGroup;
  note: string;
};

export const parkBars = [
  {
    label: 'Stony Point Park (county)',
    acres: 5.5,
    group: 'county',
    note: 'Del Valle area neighborhood park adopted by the county in 2017.',
  },
  {
    label: 'Bastrop County Nature Park (county)',
    acres: 28.5,
    group: 'county',
    note: 'On the Colorado River in Tahitian Village; adopted 2017; entirely in the 100-year floodplain.',
  },
  {
    label: 'Cedar Creek Park (county)',
    acres: 37.2,
    group: 'county',
    note: '5540 FM 535; the first county park (2008).',
  },
  {
    label: 'All three county parks',
    acres: 71,
    group: 'county-total',
    note: 'Sum of the three parks above (plan acreage).',
  },
  {
    label: 'Thousand Oaks land offered to county',
    acres: 25.1,
    group: 'proposed',
    note: 'Proposed EdgeConneX park tabled Aug. 24, 2026; returned Sept. 14 as land donation only. Final action not confirmed in records reviewed.',
  },
  {
    label: 'Stallion Station, Bastrop County side',
    acres: 288,
    group: 'ranch',
    note: "Donated to the Wilbarger Creek Conservation Alliance with TNC's help.",
  },
  {
    label: 'Stallion Station, Travis County side',
    acres: 952,
    group: 'ranch',
    note: 'Bought by Travis County, closed October 2026, Prop B bond.',
  },
  {
    label: 'McKinney Roughs (LCRA), Cedar Creek',
    acres: 1140,
    group: 'other-public',
    note: 'LCRA nature park; plan inventory acreage.',
  },
  {
    label: 'Whole Stallion Station ranch',
    acres: 1240,
    group: 'ranch-total',
    note: '952 + 288.',
  },
  {
    label: 'Travis County land along Wilbarger Creek',
    acres: 2740,
    group: 'travis',
    note: 'All Travis County purchases in the area, including Stallion Station.',
  },
] satisfies ParkBar[];

export const countyParkAcres = 71;
export const thousandOaksAcres = 25.1;
export const peerMedianAcresPer1000 = 9.6;
export const compareMaxAcres = 3000;
export const countyOnlyMaxAcres = 80;
export const populationMin = 80_000;
export const populationMax = 160_000;
export const populationStep = 1_000;
export const populationDefault = 118_908;

export const populationMarks = [
  { value: 88_723, label: '2019 estimate (parks plan)' },
  { value: 118_908, label: 'July 2025 Census estimate' },
] as const;

export const parkSourceLine =
  'Sources: Bastrop County parks plan (2021), county agenda records, Travis County and The Nature Conservancy (Nov. 16, 2026), U.S. Census Bureau. Bastropia graphic.';

export const parkFootnote =
  'Counts only county-run parks. State parks, LCRA and city parks are separate; the plan counted about 9,623 public park acres countywide in 2020, about 80% in the two state parks.';

export const parkChartSrc =
  '/images/news/southwest-stallion-station-ranch-park-elgin-wilbarger-creek-bastrop-county-parks-dec-14-2026/park-acres-comparison-chart.png';

export function countyAcres(includeThousandOaks: boolean) {
  return countyParkAcres + (includeThousandOaks ? thousandOaksAcres : 0);
}

export function visibleBars(countyOnly: boolean) {
  return countyOnly ? parkBars.filter((bar) => bar.group === 'county') : parkBars;
}

export function barMax(countyOnly: boolean) {
  return countyOnly ? countyOnlyMaxAcres : compareMaxAcres;
}

export function barShare(acres: number, max: number) {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, (acres / max) * 100));
}

/** One decimal, or two when the figure is under 1. */
export function acresPerThousand(acres: number, population: number) {
  const value = (acres / population) * 1000;
  return value.toFixed(value < 1 ? 2 : 1);
}

/** Acres still needed to match the 9.6 peer median, rounded to the nearest 10. */
export function acresToMedian(acres: number, population: number) {
  const gap = (peerMedianAcresPer1000 * population) / 1000 - acres;
  return Math.round(gap / 10) * 10;
}

export function formatGap(acres: number, population: number) {
  return acresToMedian(acres, population).toLocaleString('en-US');
}

export function formatAcres(acres: number) {
  const text = Number.isInteger(acres)
    ? acres.toLocaleString('en-US')
    : acres.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `${text} acres`;
}

export function formatPeople(count: number) {
  return count.toLocaleString('en-US');
}
