/**
 * Pollen readings for Bastrop, TX (ZIP 78602). Parsing and labels live here so
 * the fetch layer can swap providers without changing the page or the card.
 */

export const POLLEN_ZIP = '78602';
export const POLLEN_LAT = 30.11;
export const POLLEN_LON = -97.32;
export const POLLEN_PLACE = 'Bastrop, TX';
export const POLLEN_KV_KEY = 'pollen:latest';
export const POLLEN_FRESH_MS = 3 * 60 * 60 * 1000;
export const POLLEN_STALE_MS = 36 * 60 * 60 * 1000;
export const POLLEN_COM_CURRENT = `https://www.pollen.com/api/forecast/current/pollen/${POLLEN_ZIP}`;
export const POLLEN_COM_EXTENDED = `https://www.pollen.com/api/forecast/extended/pollen/${POLLEN_ZIP}`;
export const POLLEN_COM_CREDIT = 'https://www.pollen.com/';
export const GOOGLE_POLLEN_CREDIT = 'https://developers.google.com/maps/documentation/pollen';

export type PollenLevel = 'Low' | 'Moderate' | 'High' | 'Very High';
export type PollenTone = 'low' | 'moderate' | 'high' | 'very-high';
export type PollenSourceId = 'pollen.com' | 'google';

export type PollenTrigger = {
  name: string;
  label: string;
  plantType: string;
};

export type PollenDay = {
  date: string;
  index: number;
  level: PollenLevel;
  tone: PollenTone;
  triggers: PollenTrigger[];
};

export type PollenReport = {
  source: PollenSourceId;
  sourceLabel: string;
  sourceHref: string;
  zip: string;
  place: string;
  fetchedAt: string;
  forecastDate: string;
  indexScale: string;
  today: PollenDay;
  outlook: PollenDay[];
};

export type PollenCard = {
  href: '/pollen';
  value: string;
  label: string;
  detail: string;
  title: string;
  tone: PollenTone;
  alert: boolean;
};

const pollenComHeaders = {
  accept: 'application/json',
  referer: 'https://www.pollen.com/',
  'user-agent': 'BastropiaBot/1.0 (+https://bastropia.com)',
};

export function pollenComRequestHeaders() {
  return pollenComHeaders;
}

export function googlePollenUrl(apiKey: string) {
  const url = new URL('https://pollen.googleapis.com/v1/forecast:lookup');
  url.searchParams.set('key', apiKey);
  url.searchParams.set('location.latitude', String(POLLEN_LAT));
  url.searchParams.set('location.longitude', String(POLLEN_LON));
  url.searchParams.set('days', '5');
  url.searchParams.set('plantsDescription', 'false');
  return url.toString();
}

/** Pollen.com uses a 0–12 index. Low-medium and medium both read as Moderate here. */
export function pollenComLevel(index: number): PollenLevel {
  if (index < 2.5) return 'Low';
  if (index < 7.3) return 'Moderate';
  if (index < 9.7) return 'High';
  return 'Very High';
}

/** Google Universal Pollen Index is 0–5. None, very low, and low all read as Low. */
export function googlePollenLevel(value: number): PollenLevel {
  if (value <= 2) return 'Low';
  if (value === 3) return 'Moderate';
  if (value === 4) return 'High';
  return 'Very High';
}

export function pollenTone(level: PollenLevel): PollenTone {
  if (level === 'Low') return 'low';
  if (level === 'Moderate') return 'moderate';
  if (level === 'High') return 'high';
  return 'very-high';
}

export function allergenLabel(name: string) {
  const trimmed = name.trim();
  if (/^juniper$/i.test(trimmed) || /mountain cedar/i.test(trimmed) || /ashe juniper/i.test(trimmed)) {
    return 'Mountain cedar';
  }
  return trimmed;
}

export function topAllergen(day: PollenDay | null | undefined) {
  return day?.triggers[0]?.label ?? '';
}

export function formatPollenIndex(index: number) {
  return Number.isInteger(index) ? String(index) : index.toFixed(1);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function asNumber(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function dateKeyFromPeriod(period: unknown) {
  if (typeof period !== 'string' || period.length < 10) return '';
  const key = period.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(key) ? key : '';
}

function googleDateKey(value: unknown) {
  const date = asRecord(value);
  if (!date) return '';
  const year = asNumber(date.year);
  const month = asNumber(date.month);
  const day = asNumber(date.day);
  if (year == null || month == null || day == null) return '';
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseTriggers(value: unknown): PollenTrigger[] {
  if (!Array.isArray(value)) return [];
  const triggers: PollenTrigger[] = [];
  for (const item of value) {
    const row = asRecord(item);
    const name = typeof row?.Name === 'string' ? row.Name : typeof row?.displayName === 'string' ? row.displayName : '';
    if (!name.trim()) continue;
    const plantType =
      typeof row?.PlantType === 'string' ? row.PlantType : typeof row?.plantType === 'string' ? row.plantType : '';
    triggers.push({ name: name.trim(), label: allergenLabel(name), plantType });
  }
  return triggers;
}

function dayFromIndex(date: string, index: number, source: PollenSourceId, triggers: PollenTrigger[] = []): PollenDay {
  const level = source === 'google' ? googlePollenLevel(index) : pollenComLevel(index);
  return { date, index, level, tone: pollenTone(level), triggers };
}

function isPollenDay(value: unknown): value is PollenDay {
  const day = asRecord(value);
  if (!day) return false;
  return (
    typeof day.date === 'string' &&
    typeof day.index === 'number' &&
    Number.isFinite(day.index) &&
    (day.level === 'Low' || day.level === 'Moderate' || day.level === 'High' || day.level === 'Very High') &&
    (day.tone === 'low' || day.tone === 'moderate' || day.tone === 'high' || day.tone === 'very-high') &&
    Array.isArray(day.triggers)
  );
}

export function isPollenReport(value: unknown): value is PollenReport {
  const report = asRecord(value);
  if (!report) return false;
  return (
    (report.source === 'pollen.com' || report.source === 'google') &&
    typeof report.sourceLabel === 'string' &&
    typeof report.sourceHref === 'string' &&
    typeof report.zip === 'string' &&
    typeof report.place === 'string' &&
    typeof report.fetchedAt === 'string' &&
    typeof report.forecastDate === 'string' &&
    typeof report.indexScale === 'string' &&
    isPollenDay(report.today) &&
    Array.isArray(report.outlook) &&
    report.outlook.every(isPollenDay)
  );
}

export function reportAgeMs(report: PollenReport, now = new Date()) {
  const at = Date.parse(report.fetchedAt);
  return Number.isFinite(at) ? now.getTime() - at : Number.POSITIVE_INFINITY;
}

export function isFreshReport(report: PollenReport, now = new Date()) {
  return reportAgeMs(report, now) <= POLLEN_FRESH_MS;
}

export function isUsableReport(report: PollenReport, now = new Date()) {
  return reportAgeMs(report, now) <= POLLEN_STALE_MS;
}

/**
 * Build a report from Pollen.com's current (today + triggers) and extended
 * (five daily indexes) payloads. Either payload alone is not enough.
 */
export function reportFromPollenCom(current: unknown, extended: unknown, fetchedAt: string): PollenReport | null {
  const currentRoot = asRecord(current);
  const extendedRoot = asRecord(extended);
  const currentLoc = asRecord(currentRoot?.Location);
  const extendedLoc = asRecord(extendedRoot?.Location);
  const currentPeriods = Array.isArray(currentLoc?.periods) ? currentLoc.periods : [];
  const extendedPeriods = Array.isArray(extendedLoc?.periods) ? extendedLoc.periods : [];
  const todayPeriod = currentPeriods.map(asRecord).find((period) => period?.Type === 'Today');
  const todayIndex = asNumber(todayPeriod?.Index);
  if (todayIndex == null) return null;

  const outlook: PollenDay[] = [];
  for (const item of extendedPeriods) {
    const period = asRecord(item);
    const date = dateKeyFromPeriod(period?.Period);
    const index = asNumber(period?.Index);
    if (!date || index == null) continue;
    outlook.push(dayFromIndex(date, index, 'pollen.com'));
  }
  if (outlook.length < 3) return null;

  const todayDate =
    outlook[0]?.date ||
    dateKeyFromPeriod(currentRoot?.ForecastDate) ||
    fetchedAt.slice(0, 10);
  const triggers = parseTriggers(todayPeriod?.Triggers);
  const today = dayFromIndex(todayDate, todayIndex, 'pollen.com', triggers);
  const matched = outlook.find((day) => day.date === todayDate);
  if (matched) {
    matched.index = today.index;
    matched.level = today.level;
    matched.tone = today.tone;
    matched.triggers = triggers;
  } else {
    outlook.unshift(today);
  }

  const forecastDate =
    typeof currentRoot?.ForecastDate === 'string'
      ? currentRoot.ForecastDate
      : typeof extendedRoot?.ForecastDate === 'string'
        ? extendedRoot.ForecastDate
        : fetchedAt;

  return {
    source: 'pollen.com',
    sourceLabel: 'Pollen.com',
    sourceHref: POLLEN_COM_CREDIT,
    zip: POLLEN_ZIP,
    place: typeof currentLoc?.DisplayLocation === 'string' ? currentLoc.DisplayLocation : POLLEN_PLACE,
    fetchedAt,
    forecastDate,
    indexScale: '0–12',
    today,
    outlook: outlook.slice(0, 5),
  };
}

function googleIndex(info: unknown) {
  const row = asRecord(info);
  const indexInfo = asRecord(row?.indexInfo);
  return asNumber(indexInfo?.value);
}

function googleTriggers(day: Record<string, unknown>): PollenTrigger[] {
  const plants = Array.isArray(day.plantInfo) ? day.plantInfo : [];
  const ranked = plants
    .map((item) => {
      const row = asRecord(item);
      const name = typeof row?.displayName === 'string' ? row.displayName : typeof row?.code === 'string' ? row.code : '';
      const index = googleIndex(row);
      const plantType = typeof row?.code === 'string' ? row.code : '';
      return name && index != null ? { name, index, plantType } : null;
    })
    .filter((item): item is { name: string; index: number; plantType: string } => Boolean(item))
    .sort((a, b) => b.index - a.index);
  if (ranked.length) {
    return ranked.slice(0, 3).map((item) => ({
      name: item.name,
      label: allergenLabel(item.name),
      plantType: item.plantType,
    }));
  }
  const types = Array.isArray(day.pollenTypeInfo) ? day.pollenTypeInfo : [];
  return types
    .map((item) => {
      const row = asRecord(item);
      const name = typeof row?.displayName === 'string' ? row.displayName : typeof row?.code === 'string' ? row.code : '';
      const index = googleIndex(row);
      return name && index != null ? { name, index } : null;
    })
    .filter((item): item is { name: string; index: number } => Boolean(item))
    .sort((a, b) => b.index - a.index)
    .slice(0, 3)
    .map((item) => ({ name: item.name, label: allergenLabel(item.name), plantType: item.name }));
}

function googleDayIndex(day: Record<string, unknown>) {
  const plants = Array.isArray(day.plantInfo) ? day.plantInfo : [];
  const plantMax = plants.reduce<number | null>((max, item) => {
    const value = googleIndex(item);
    if (value == null) return max;
    return max == null ? value : Math.max(max, value);
  }, null);
  if (plantMax != null) return plantMax;
  const types = Array.isArray(day.pollenTypeInfo) ? day.pollenTypeInfo : [];
  return types.reduce<number | null>((max, item) => {
    const value = googleIndex(item);
    if (value == null) return max;
    return max == null ? value : Math.max(max, value);
  }, null);
}

export function reportFromGoogle(payload: unknown, fetchedAt: string): PollenReport | null {
  const root = asRecord(payload);
  const daily = Array.isArray(root?.dailyInfo) ? root.dailyInfo : [];
  const outlook: PollenDay[] = [];
  for (const item of daily) {
    const day = asRecord(item);
    if (!day) continue;
    const date = googleDateKey(day.date);
    const index = googleDayIndex(day);
    if (!date || index == null) continue;
    outlook.push(dayFromIndex(date, index, 'google', googleTriggers(day)));
  }
  if (!outlook.length) return null;
  return {
    source: 'google',
    sourceLabel: 'Google Pollen API',
    sourceHref: GOOGLE_POLLEN_CREDIT,
    zip: POLLEN_ZIP,
    place: POLLEN_PLACE,
    fetchedAt,
    forecastDate: outlook[0].date,
    indexScale: '0–5',
    today: outlook[0],
    outlook: outlook.slice(0, 5),
  };
}

export function pollenCard(report: PollenReport | null): PollenCard | null {
  if (!report) return null;
  const allergen = topAllergen(report.today);
  return {
    href: '/pollen',
    value: report.today.level,
    label: 'Pollen',
    detail: allergen || POLLEN_PLACE,
    title: allergen
      ? `${report.today.level} pollen in Bastrop County. Top allergen: ${allergen}.`
      : `${report.today.level} pollen in Bastrop County.`,
    tone: report.today.tone,
    alert: report.today.tone === 'high' || report.today.tone === 'very-high',
  };
}

export function pollenAnswer(report: PollenReport | null, stamp: string) {
  if (!report) {
    return `Pollen data for Bastrop County is unavailable right now, so this page does not state a count. Cedar fever season in Central Texas usually runs from December through February. Updated ${stamp}.`;
  }
  const allergen = topAllergen(report.today);
  const top = allergen ? ` The top allergen is ${allergen.toLowerCase()}.` : '';
  return `The pollen count in Bastrop County today is ${report.today.level.toLowerCase()} (${formatPollenIndex(report.today.index)} on the ${report.indexScale} index) for ${report.place}.${top} Source: ${report.sourceLabel}; updated ${stamp}.`;
}

export function pollenFaqs(report: PollenReport | null, stamp: string): { q: string; a: string }[] {
  const today = pollenAnswer(report, stamp);
  return [
    { q: 'What is the pollen count in Bastrop County today?', a: today },
    {
      q: 'What is cedar fever?',
      a: 'Cedar fever is the local name for the allergy season driven by mountain cedar, also called Ashe juniper. In Bastrop County that pollen is often the top trigger from December through February.',
    },
    {
      q: 'When is cedar fever season in Central Texas?',
      a: 'Mountain cedar pollen usually peaks from December through February. A dry, windy day can push the count up. Rain can knock it down for a short time.',
    },
    {
      q: 'Where does this pollen count come from?',
      a: report
        ? `${report.sourceLabel} supplies the forecast for ${report.place}, ZIP ${report.zip}. Bastropia repeats that reading. It is a forecast index, not a grain count from a local pollen trap.`
        : 'When the forecast source does not load, this page does not invent a count.',
    },
  ];
}
