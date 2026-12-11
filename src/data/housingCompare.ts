export const housingPeriod = 'November 2026 vs November 2025';

export const housingCaption =
  'Data: Unlock MLS. Residential for-sale and lease figures as published; Bastropia did not adjust them.';

export const housingSource = {
  name: 'Unlock MLS, November 2026 Central Texas Housing Report (released Dec. 10, 2026)',
  url: 'https://www.unlockmls.com/news/november-2026-central-texas-housing-report',
};

export const housingMetrics = [
  { id: 'medianPrice', label: 'Median price', heading: 'Median sale price' },
  { id: 'homesSold', label: 'Homes sold', heading: 'Homes sold' },
  { id: 'monthsInventory', label: 'Months of inventory', heading: 'Months of inventory' },
  { id: 'medianRent', label: 'Median rent', heading: 'Median rent' },
] as const;

export type HousingMetric = (typeof housingMetrics)[number]['id'];

export type HousingArea = {
  name: string;
  medianPrice: number;
  medianPriceChangePct: number;
  homesSold: number;
  homesSoldChangePct: number;
  monthsInventory: number;
  monthsInventoryChange: number;
  medianRent: number;
  medianRentChangePct: number;
};

export const housingAreas: HousingArea[] = [
  {
    name: 'Bastrop County',
    medianPrice: 344994,
    medianPriceChangePct: -3.5,
    homesSold: 68,
    homesSoldChangePct: -22.7,
    monthsInventory: 8.5,
    monthsInventoryChange: -1.5,
    medianRent: 1763,
    medianRentChangePct: -7.2,
  },
  {
    name: 'Travis County',
    medianPrice: 435990,
    medianPriceChangePct: -13.3,
    homesSold: 799,
    homesSoldChangePct: -12.3,
    monthsInventory: 6.1,
    monthsInventoryChange: -0.3,
    medianRent: 2100,
    medianRentChangePct: -2.2,
  },
  {
    name: 'Williamson County',
    medianPrice: 365000,
    medianPriceChangePct: -12.0,
    homesSold: 625,
    homesSoldChangePct: -12.6,
    monthsInventory: 5.5,
    monthsInventoryChange: 0,
    medianRent: 2100,
    medianRentChangePct: 5.3,
  },
  {
    name: 'Hays County',
    medianPrice: 324450,
    medianPriceChangePct: -15.0,
    homesSold: 264,
    homesSoldChangePct: -7.0,
    monthsInventory: 6.3,
    monthsInventoryChange: 0.2,
    medianRent: 1899,
    medianRentChangePct: -2.6,
  },
  {
    name: 'Caldwell County',
    medianPrice: 245125,
    medianPriceChangePct: -10.5,
    homesSold: 38,
    homesSoldChangePct: 26.7,
    monthsInventory: 5.5,
    monthsInventoryChange: -2.2,
    medianRent: 1750,
    medianRentChangePct: 7.7,
  },
  {
    name: 'Austin-Round Rock-San Marcos metro',
    medianPrice: 382783,
    medianPriceChangePct: -10.5,
    homesSold: 1794,
    homesSoldChangePct: -11.5,
    monthsInventory: 6.0,
    monthsInventoryChange: -0.2,
    medianRent: 2100,
    medianRentChangePct: 5.0,
  },
];

export function housingShortName(name: string) {
  if (name === 'Austin-Round Rock-San Marcos metro') return 'Metro';
  return name.replace(/ County$/, '');
}

export function housingHighlight(name: string) {
  return name === 'Bastrop County';
}

function money(value: number) {
  return `$${value.toLocaleString('en-US')}`;
}

function signed(value: number) {
  const digits = Math.abs(value).toFixed(1);
  if (value > 0) return `+${digits}`;
  if (value < 0) return `−${digits}`;
  return '0.0';
}

export function housingValue(metric: HousingMetric, area: HousingArea) {
  if (metric === 'medianPrice') return money(area.medianPrice);
  if (metric === 'medianRent') return money(area.medianRent);
  if (metric === 'homesSold') return area.homesSold.toLocaleString('en-US');
  return `${area.monthsInventory.toFixed(1)} mo`;
}

export function housingChange(metric: HousingMetric, area: HousingArea) {
  if (metric === 'monthsInventory') {
    if (area.monthsInventoryChange === 0) return 'unchanged';
    return `${signed(area.monthsInventoryChange)} mo`;
  }
  const pct =
    metric === 'medianPrice'
      ? area.medianPriceChangePct
      : metric === 'homesSold'
        ? area.homesSoldChangePct
        : area.medianRentChangePct;
  if (pct === 0) return 'unchanged';
  return `${signed(pct)}%`;
}

export function housingShare(metric: HousingMetric, area: HousingArea, areas = housingAreas) {
  const max = Math.max(...areas.map((item) => item[metric]));
  if (max <= 0) return 0;
  return (area[metric] / max) * 100;
}

export function housingStatus(metric: HousingMetric) {
  const heading = housingMetrics.find((item) => item.id === metric)?.heading ?? metric;
  const bits = housingAreas.map(
    (area) => `${area.name}, ${housingValue(metric, area)}, ${housingChange(metric, area)}`,
  );
  return `${heading}. ${bits.join('. ')}.`;
}
