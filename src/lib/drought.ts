/**
 * U.S. Drought Monitor county statistics and the Texas Water Development /
 * Texas A&M Forest Service KBDI county layer for Bastrop County (FIPS 48021).
 */

export const BASTROP_FIPS = '48021';
export const USDM_SOURCE = 'https://droughtmonitor.unl.edu/CurrentMap/StateDroughtMonitor.aspx?TX';
export const KBDI_SOURCE = 'https://twc.tamu.edu/kbdi';
export const KBDI_QUERY =
  "https://twcgis.tamu.edu/arcgis/rest/services/KBDI/KBDI_Current_Map/FeatureServer/0/query?where=NAME%3D%27Bastrop%27&outFields=NAME%2CKBDI_MEAN%2CKBDI_MAX%2CKBDI_MIN%2CDATE&returnGeometry=false&f=json";
export const DROUGHT_FRESH_MS = 60 * 60 * 1000;
export const DROUGHT_STALE_MS = 36 * 60 * 60 * 1000;

export type DroughtCategory = 'None' | 'D0' | 'D1' | 'D2' | 'D3' | 'D4';

export type UsdmReading = {
  mapDate: string;
  validStart: string;
  validEnd: string;
  none: number;
  d0: number;
  d1: number;
  d2: number;
  d3: number;
  d4: number;
  category: DroughtCategory;
  label: string;
};

export type KbdiReading = {
  date: string;
  mean: number;
  min: number;
  max: number;
};

export type DroughtReport = {
  fetchedAt: string;
  usdm: UsdmReading | null;
  kbdi: KbdiReading | null;
};

const CATEGORY_LABEL: Record<DroughtCategory, string> = {
  None: 'No drought listed',
  D0: 'D0 Abnormally Dry',
  D1: 'D1 Moderate Drought',
  D2: 'D2 Severe Drought',
  D3: 'D3 Extreme Drought',
  D4: 'D4 Exceptional Drought',
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

export function usdmApiUrl(now = new Date()) {
  const end = new Date(now);
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - 45);
  const fmt = (date: Date) =>
    `${String(date.getUTCMonth() + 1).padStart(2, '0')}/${String(date.getUTCDate()).padStart(2, '0')}/${date.getUTCFullYear()}`;
  return `https://usdmdataservices.unl.edu/api/CountyStatistics/GetDroughtSeverityStatisticsByAreaPercent?aoi=${BASTROP_FIPS}&startdate=${fmt(start)}&enddate=${fmt(end)}&statisticsType=1`;
}

export function categoryFromPercents(row: { none: number; d0: number; d1: number; d2: number; d3: number; d4: number }): DroughtCategory {
  if (row.d4 > 0) return 'D4';
  if (row.d3 > 0) return 'D3';
  if (row.d2 > 0) return 'D2';
  if (row.d1 > 0) return 'D1';
  if (row.d0 > 0) return 'D0';
  return 'None';
}

export function parseUsdm(payload: unknown): UsdmReading | null {
  const rows = Array.isArray(payload) ? payload : [];
  const parsed = rows
    .map((item) => asRecord(item))
    .filter((row): row is Record<string, unknown> => Boolean(row))
    .map((row) => {
      const none = asNumber(row.none) ?? 0;
      const d0 = asNumber(row.d0) ?? 0;
      const d1 = asNumber(row.d1) ?? 0;
      const d2 = asNumber(row.d2) ?? 0;
      const d3 = asNumber(row.d3) ?? 0;
      const d4 = asNumber(row.d4) ?? 0;
      const category = categoryFromPercents({ none, d0, d1, d2, d3, d4 });
      return {
        mapDate: asText(row.mapDate).slice(0, 10),
        validStart: asText(row.validStart).slice(0, 10),
        validEnd: asText(row.validEnd).slice(0, 10),
        none,
        d0,
        d1,
        d2,
        d3,
        d4,
        category,
        label: CATEGORY_LABEL[category],
      } satisfies UsdmReading;
    })
    .filter((row) => row.mapDate);
  parsed.sort((a, b) => b.mapDate.localeCompare(a.mapDate));
  return parsed[0] ?? null;
}

export function parseKbdi(payload: unknown): KbdiReading | null {
  const root = asRecord(payload);
  const features = Array.isArray(root?.features) ? root.features : [];
  const first = asRecord(features[0]);
  const attrs = asRecord(first?.attributes);
  if (!attrs) return null;
  const mean = asNumber(attrs.KBDI_MEAN);
  const min = asNumber(attrs.KBDI_MIN);
  const max = asNumber(attrs.KBDI_MAX);
  const date = asText(attrs.DATE);
  if (mean == null || min == null || max == null || !date) return null;
  return { date, mean, min, max };
}

export function isDroughtReport(value: unknown): value is DroughtReport {
  const row = asRecord(value);
  return Boolean(row && typeof row.fetchedAt === 'string' && ('usdm' in row) && ('kbdi' in row));
}

export function isFreshDrought(report: DroughtReport, now = new Date()) {
  const at = Date.parse(report.fetchedAt);
  return Number.isFinite(at) && now.getTime() - at <= DROUGHT_FRESH_MS;
}

export function isUsableDrought(report: DroughtReport, now = new Date()) {
  const at = Date.parse(report.fetchedAt);
  return Number.isFinite(at) && now.getTime() - at <= DROUGHT_STALE_MS;
}

export function droughtAnswer(report: DroughtReport | null, burnStatus: string, stamp: string) {
  const usdm = report?.usdm
    ? `The U.S. Drought Monitor lists Bastrop County as ${report.usdm.label} on the ${report.usdm.mapDate} map.`
    : 'The U.S. Drought Monitor county file did not load, so this page does not invent a drought category.';
  const kbdi = report?.kbdi
    ? ` The Keetch-Byram Drought Index county mean is ${Math.round(report.kbdi.mean)} (range ${report.kbdi.min}–${report.kbdi.max}) for ${report.kbdi.date}.`
    : ' The KBDI county reading did not load.';
  return `${usdm}${kbdi} Burn ban status on this desk: ${burnStatus}. Watering rules depend on the provider. Checked ${stamp}.`;
}

export function droughtFaqs(report: DroughtReport | null, burnStatus: string, stamp: string) {
  return [
    {
      q: 'What drought category is Bastrop County in?',
      a: report?.usdm
        ? `${report.usdm.label}. The U.S. Drought Monitor map date is ${report.usdm.mapDate}, valid ${report.usdm.validStart} through ${report.usdm.validEnd}.`
        : 'The Drought Monitor county statistics did not load. Check droughtmonitor.unl.edu for the current Texas map.',
    },
    {
      q: 'What is the KBDI for Bastrop County?',
      a: report?.kbdi
        ? `Texas A&M Forest Service / Texas Water Development Board county values for ${report.kbdi.date}: mean ${Math.round(report.kbdi.mean)}, minimum ${report.kbdi.min}, maximum ${report.kbdi.max}. The index runs from 0 to 800.`
        : 'The KBDI county layer did not load. The current map is at twc.tamu.edu/kbdi.',
    },
    {
      q: 'Is there a burn ban in Bastrop County?',
      a: `${burnStatus}. The county outdoor-burning page is the order. This drought page repeats the same desk reading used on /burn-ban.`,
    },
    {
      q: 'Are there watering restrictions in Bastrop County?',
      a: `Each water provider sets its own stage. Aqua’s current reading is listed on this page when it was verified. Other providers show “Check current stage” with the official link. Checked ${stamp}.`,
    },
  ];
}
