/**
 * Editable watering-stage list for Bastrop County providers.
 * Fill `stage` only after reading the official page. Record `sourceUrl` and
 * `checked`. If the current stage is not on that page, leave `stage` null so
 * the drought page says “Check current stage.”
 */
export type WaterProvider = {
  id: string;
  name: string;
  area: string;
  href: string;
  sourceUrl: string;
  checked: string;
  /** Verified wording from the official page, or null. */
  stage: string | null;
  note: string;
};

export const waterRestrictionsChecked = '2026-12-29';

export const waterProviders: WaterProvider[] = [
  {
    id: 'aqua',
    name: 'Aqua Water Supply Corporation',
    area: 'Much of rural Bastrop County, including areas outside the city systems',
    href: 'https://www.aquawsc.com/conservation-environment/water-conservation/water-restrictions/',
    sourceUrl: 'https://www.aquawsc.com/conservation-environment/water-conservation/water-restrictions/',
    checked: '2026-12-29',
    stage: 'No drought restrictions',
    note: 'Aqua’s drought page says that effective October 5, 2026, Stage 2 was lifted and drought-related watering restrictions are no longer in effect.',
  },
  {
    id: 'bastrop',
    name: 'City of Bastrop',
    area: 'City of Bastrop water customers',
    href: 'https://www.cityofbastrop.org/page/Water.Drought_Contingency_Plan',
    sourceUrl: 'https://www.cityofbastrop.org/page/Water.Drought_Contingency_Plan',
    checked: '2026-12-29',
    stage: null,
    note: 'The city posts its Drought Contingency Plan. The current stage was not stated on that page when it was checked.',
  },
  {
    id: 'elgin',
    name: 'City of Elgin',
    area: 'City of Elgin water customers',
    href: 'https://www.elgintexas.gov/255/Utilities',
    sourceUrl: 'https://www.elgintexas.gov/255/Utilities',
    checked: '2026-12-29',
    stage: null,
    note: 'Elgin’s utilities page is the city water desk. A current drought stage was not posted there when it was checked.',
  },
  {
    id: 'smithville',
    name: 'City of Smithville',
    area: 'City of Smithville water customers',
    href: 'https://www.ci.smithville.tx.us/169/Utilities',
    sourceUrl: 'https://www.ci.smithville.tx.us/169/Utilities',
    checked: '2026-12-29',
    stage: null,
    note: 'Smithville’s utilities page is the city water desk. A current drought stage was not posted there when it was checked.',
  },
  {
    id: 'mud1',
    name: 'Bastrop County MUD No. 1',
    area: 'The district posts Aqua’s drought update for its customers',
    href: 'https://bastropcountymud1.com/conservation/drought-restrictions/',
    sourceUrl: 'https://bastropcountymud1.com/conservation/drought-restrictions/',
    checked: '2026-12-29',
    stage: 'No drought restrictions',
    note: 'The district page repeats Aqua’s October 5, 2026 notice that Stage 2 was lifted and drought-related watering restrictions are no longer in effect.',
  },
];
