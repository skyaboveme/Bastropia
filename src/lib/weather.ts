export const forecastTowns = {
  Bastrop: { latitude: 30.1105, longitude: -97.3153, grid: 'EWX/172,84' },
  Elgin: { latitude: 30.3499, longitude: -97.3705, grid: 'EWX/170,94' },
  Smithville: { latitude: 30.0086, longitude: -97.1594, grid: 'EWX/178,79' },
  'Cedar Creek': { latitude: 30.0838, longitude: -97.4945, grid: 'EWX/165,83' },
  McDade: { latitude: 30.2827, longitude: -97.2386, grid: 'EWX/175,91' },
  Paige: { latitude: 30.2129, longitude: -97.1258, grid: 'EWX/179,88' },
} as const;

export type TownName = keyof typeof forecastTowns;

export type DailyForecast = {
  date: string;
  high: number;
  low: number;
  /** False when no daytime period fed this day (the evening "Tonight" row). Then high is not a real high. */
  hasHigh?: boolean;
  /** False when no overnight period fed this day. Then low is not a real low. */
  hasLow?: boolean;
  code: number;
  /** Chance of rain, 0–100. */
  rain: number;
  /** Forecast amount for the day, in inches. */
  inches: number;
};

/** "a high of 61° and a low of 38°", only the halves the forecast really has. Empty when neither. */
export function highLowPhrase(day: DailyForecast | undefined, style: 'long' | 'short' = 'long') {
  if (!day) return '';
  const parts = [
    day.hasHigh !== false ? (style === 'long' ? `a high of ${day.high}°` : `high ${day.high}°`) : '',
    day.hasLow !== false ? (style === 'long' ? `a low of ${day.low}°` : `low ${day.low}°`) : '',
  ].filter(Boolean);
  return parts.join(' and ');
}

export type Forecast = {
  town: TownName;
  temp: number;
  feels: number;
  humidity: number;
  wind: number;
  code: number;
  /** True during local daytime, used for the current-conditions banner art. */
  isDay: boolean;
  /** Header photo for the current sky. */
  scene: WeatherScene;
  daily: DailyForecast[];
};

export type WeatherScene = 'sunny' | 'rain' | 'storm' | 'rainbow';

const weatherHeroes: Record<WeatherScene, string> = {
  sunny: '/images/header/weather-sunny.webp',
  rain: '/images/header/weather-rain.webp',
  storm: '/images/header/weather-storm.webp',
  rainbow: '/images/header/weather-rainbow.webp',
};

/** Which header photo matches the sky right now. */
export function weatherScene(code: number, phrase = '', recentRain = false): WeatherScene {
  const text = phrase.toLowerCase();
  const storm = code >= 95 || /thunder|t-?storm/.test(text);
  const wet = (code >= 45 && code <= 86) || /rain|shower|drizzle|snow|sleet|precip|fog|mist/.test(text);
  const clearing = /then (mostly )?(sunny|clear|fair)|clearing/.test(text);
  if (storm && !clearing) return 'storm';
  if (clearing && (wet || recentRain)) return 'rainbow';
  if (wet) return 'rain';
  if (recentRain) return 'rainbow';
  return 'sunny';
}

export function weatherHeroSrc(scene: WeatherScene) {
  return weatherHeroes[scene];
}

export type WeatherAlert = {
  event: string;
  headline: string;
  severity: string;
  ends: string | null;
};

const cache = new Map<string, { at: number; value: Forecast }>();
let alertCache: { at: number; value: WeatherAlert[] } | null = null;

const nwsHeaders = {
  Accept: 'application/geo+json',
  'User-Agent': 'Bastropia/1.0 (https://bastropia.com; weather@bastropia.com)',
};

export function weatherLabel(code: number) {
  if (code === 0) return 'Clear';
  if (code === 1) return 'Mostly clear';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Cloudy';
  if (code <= 48) return 'Fog';
  if (code <= 57) return 'Drizzle';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Showers';
  if (code <= 86) return 'Snow showers';
  if (code >= 95) return 'Thunderstorms';
  return 'Forecast';
}

export function isTown(value: string | null): value is TownName {
  return Boolean(value && value in forecastTowns);
}

export function rainAmount(inches: number) {
  if (!Number.isFinite(inches) || inches < 0.01) return '0 in';
  if (inches < 0.1) return `${inches.toFixed(2)} in`;
  return `${inches.toFixed(1)} in`;
}

function roundInches(inches: number) {
  if (!Number.isFinite(inches) || inches <= 0) return 0;
  return Math.round(inches * 100) / 100;
}

function recentInches(values: { validTime?: string; value?: number | null }[], now = Date.now()) {
  const startWindow = now - 6 * 60 * 60 * 1000;
  let mm = 0;
  for (const item of values) {
    const start = item.validTime?.split('/')[0];
    if (!start) continue;
    const at = Date.parse(start);
    if (Number.isNaN(at) || at < startWindow || at > now) continue;
    mm += Number(item.value) || 0;
  }
  return mm / 25.4;
}

function inchesByDay(values: { validTime?: string; value?: number | null }[]) {
  const byDay = new Map<string, number>();
  for (const item of values) {
    const start = item.validTime?.split('/')[0];
    if (!start) continue;
    const date = chicagoDate(start);
    const mm = Number(item.value) || 0;
    byDay.set(date, (byDay.get(date) ?? 0) + mm);
  }
  const inches = new Map<string, number>();
  for (const [date, mm] of byDay) inches.set(date, roundInches(mm / 25.4));
  return inches;
}

/** Rough WMO-style code from an NWS short forecast phrase. */
function codeFromPhrase(text: string) {
  const t = text.toLowerCase();
  if (/thunder|t-?storm/.test(t)) return 95;
  if (/snow|sleet|ice/.test(t)) return 71;
  if (/shower/.test(t)) return 80;
  if (/drizzle/.test(t)) return 51;
  if (/rain|precip/.test(t)) return 63;
  if (/fog|mist|haze/.test(t)) return 45;
  if (/overcast/.test(t)) return 3;
  if (/mostly cloudy|considerable cloud/.test(t)) return 3;
  if (/partly cloudy|partly sunny|mostly sunny|mostly clear/.test(t)) return 2;
  if (/cloud/.test(t)) return 3;
  if (/sunny|clear|fair/.test(t)) return 0;
  return 1;
}

function windMph(value: string) {
  const match = value.match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

function chicagoDate(iso: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date(iso));
}

function chicagoHour(at = new Date()) {
  return Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }).format(at),
  );
}

export type NwsPeriod = {
  startTime: string;
  isDaytime: boolean;
  temperature: number;
  shortForecast: string;
  windSpeed?: string;
  relativeHumidity?: { value?: number | null };
  probabilityOfPrecipitation?: { value?: number | null };
  dewpoint?: { value?: number | null };
};

type GridLayer = {
  uom?: string;
  values?: { validTime?: string; value?: number | null }[];
};

function gridTempF(value: number, uom?: string) {
  if (uom && /degF|fahrenheit/i.test(uom)) return Math.round(value);
  return Math.round((value * 9) / 5 + 32);
}

function gridTempsByDay(layer: GridLayer | undefined) {
  const byDay = new Map<string, number>();
  for (const item of layer?.values ?? []) {
    const start = item.validTime?.split('/')[0];
    if (!start || item.value == null || !Number.isFinite(item.value)) continue;
    byDay.set(chicagoDate(start), gridTempF(item.value, layer?.uom));
  }
  return byDay;
}

/** Daily rows from the NWS 12-hour period list. Evening lists often start with Tonight, so today can lack a high. */
export function dailyFromNwsPeriods(
  periods: NwsPeriod[],
  amounts: Map<string, number>,
): DailyForecast[] {
  const byDay = new Map<string, DailyForecast>();
  for (const period of periods) {
    const date = chicagoDate(period.startTime);
    const rain = period.probabilityOfPrecipitation?.value ?? 0;
    const existing = byDay.get(date);
    if (!existing) {
      byDay.set(date, {
        date,
        high: period.temperature,
        low: period.temperature,
        hasHigh: Boolean(period.isDaytime),
        hasLow: !period.isDaytime,
        code: codeFromPhrase(period.shortForecast),
        rain,
        inches: amounts.get(date) ?? 0,
      });
      continue;
    }
    if (period.isDaytime) {
      existing.high = existing.hasHigh ? Math.max(existing.high, period.temperature) : period.temperature;
      existing.hasHigh = true;
      existing.code = codeFromPhrase(period.shortForecast);
      existing.rain = Math.max(existing.rain, rain);
    } else {
      existing.low = existing.hasLow ? Math.min(existing.low, period.temperature) : period.temperature;
      existing.hasLow = true;
      existing.rain = Math.max(existing.rain, rain);
    }
  }
  return [...byDay.values()];
}

/** Fill a missing daytime high or overnight low from the NWS grid, which still holds today's max after This Afternoon drops off. */
export function applyGridDayTemps(
  daily: DailyForecast[],
  maxTemperature?: GridLayer,
  minTemperature?: GridLayer,
): DailyForecast[] {
  const highs = gridTempsByDay(maxTemperature);
  const lows = gridTempsByDay(minTemperature);
  return daily.map((day) => {
    const next = { ...day };
    if (next.hasHigh === false) {
      const high = highs.get(day.date);
      if (high != null) {
        next.high = high;
        next.hasHigh = true;
      }
    }
    if (next.hasLow === false) {
      const low = lows.get(day.date);
      if (low != null) {
        next.low = low;
        next.hasLow = true;
      }
    }
    return next;
  });
}

const NWS_CACHE_SECONDS = 600;

type EdgeCache = {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
};

/** Worker Cache API. Absent in Node, and optional when the binding throws. */
function edgeCache(): EdgeCache | null {
  try {
    const storage = (globalThis as { caches?: { default?: EdgeCache } }).caches;
    return storage?.default ?? null;
  } catch {
    return null;
  }
}

async function nwsJson(url: string) {
  const cache = edgeCache();
  const request = new Request(url, { method: 'GET' });
  if (cache) {
    try {
      const hit = await cache.match(request);
      if (hit) return hit.json();
    } catch {
      /* A cold cache still falls through to the network. */
    }
  }

  const response = await fetch(url, {
    headers: nwsHeaders,
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`NWS ${response.status}`);
  const data = await response.json();
  if (cache) {
    try {
      await cache.put(
        request,
        new Response(JSON.stringify(data), {
          headers: {
            'content-type': 'application/json',
            'cache-control': `public, max-age=${NWS_CACHE_SECONDS}`,
          },
        }),
      );
    } catch {
      /* The in-memory forecast cache still covers this isolate. */
    }
  }
  return data;
}

async function forecastFromNws(town: TownName): Promise<Forecast> {
  const { grid } = forecastTowns[town];
  const [hourlyPayload, dailyPayload] = await Promise.all([
    nwsJson(`https://api.weather.gov/gridpoints/${grid}/forecast/hourly`),
    nwsJson(`https://api.weather.gov/gridpoints/${grid}/forecast`),
  ]);

  const hourly = (hourlyPayload.properties?.periods ?? []) as NwsPeriod[];
  const periods = (dailyPayload.properties?.periods ?? []) as NwsPeriod[];
  const now = hourly[0];
  if (!now) throw new Error('NWS hourly empty');

  let amounts = new Map<string, number>();
  let fell = 0;
  let maxTemperature: GridLayer | undefined;
  let minTemperature: GridLayer | undefined;
  try {
    const gridPayload = await nwsJson(`https://api.weather.gov/gridpoints/${grid}`);
    const amountsRaw = gridPayload.properties?.quantitativePrecipitation?.values ?? [];
    amounts = inchesByDay(amountsRaw);
    fell = recentInches(amountsRaw);
    maxTemperature = gridPayload.properties?.maxTemperature;
    minTemperature = gridPayload.properties?.minTemperature;
  } catch {
    /* The chance of rain still stands when the amount is missing. */
  }

  const daily = applyGridDayTemps(dailyFromNwsPeriods(periods, amounts), maxTemperature, minTemperature);

  const humidity = Math.round(now.relativeHumidity?.value ?? 0);
  const dewC = now.dewpoint?.value;
  const feels =
    dewC == null
      ? now.temperature
      : Math.round(now.temperature - Math.max(0, (humidity - 40) / 4));
  const phrase = now.shortForecast ?? '';
  const code = codeFromPhrase(phrase);
  const hour = chicagoHour();

  return {
    town,
    temp: Math.round(now.temperature),
    feels,
    humidity,
    wind: windMph(now.windSpeed ?? '0'),
    code,
    isDay: typeof now.isDaytime === 'boolean' ? now.isDaytime : hour >= 7 && hour < 19,
    scene: weatherScene(code, phrase, fell >= 0.02),
    daily: daily.slice(0, 7),
  };
}

async function forecastFromOpenMeteo(town: TownName): Promise<Forecast> {
  const place = forecastTowns[town];
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(place.latitude));
  url.searchParams.set('longitude', String(place.longitude));
  url.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day',
  );
  url.searchParams.set('daily', 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum');
  url.searchParams.set('timezone', 'America/Chicago');
  url.searchParams.set('forecast_days', '7');
  url.searchParams.set('temperature_unit', 'fahrenheit');
  url.searchParams.set('wind_speed_unit', 'mph');
  url.searchParams.set('precipitation_unit', 'inch');
  url.searchParams.set('hourly', 'precipitation');
  url.searchParams.set('past_hours', '6');
  const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error(`Open-Meteo ${response.status}`);
  const data = await response.json();
  const code = data.current.weather_code;
  const times = (data.hourly?.time ?? []) as string[];
  const amounts = (data.hourly?.precipitation ?? []) as number[];
  const nowMs = Date.now();
  const startWindow = nowMs - 6 * 60 * 60 * 1000;
  let fell = 0;
  for (let index = 0; index < times.length; index++) {
    const at = Date.parse(times[index]);
    if (at >= startWindow && at <= nowMs) fell += Number(amounts[index]) || 0;
  }
  return {
    town,
    temp: Math.round(data.current.temperature_2m),
    feels: Math.round(data.current.apparent_temperature),
    humidity: Math.round(data.current.relative_humidity_2m),
    wind: Math.round(data.current.wind_speed_10m),
    code,
    isDay: data.current.is_day !== 0,
    scene: weatherScene(code, '', fell >= 0.02),
    daily: data.daily.time.map((date: string, index: number) => ({
      date,
      high: Math.round(data.daily.temperature_2m_max[index]),
      low: Math.round(data.daily.temperature_2m_min[index]),
      code: data.daily.weather_code[index],
      rain: data.daily.precipitation_probability_max[index] ?? 0,
      inches: roundInches(Number(data.daily.precipitation_sum?.[index]) || 0),
    })),
  };
}

export type TownSpot = {
  town: TownName;
  latitude: number;
  longitude: number;
  temp: number | null;
  label: string;
};

const spotCache = new Map<string, { at: number; value: TownSpot }>();

async function spotFromNws(town: TownName): Promise<TownSpot> {
  const place = forecastTowns[town];
  const payload = await nwsJson(`https://api.weather.gov/gridpoints/${place.grid}/forecast/hourly`);
  const now = (payload.properties?.periods ?? [])[0] as NwsPeriod | undefined;
  if (!now) throw new Error('NWS hourly empty');
  return {
    town,
    latitude: place.latitude,
    longitude: place.longitude,
    temp: Math.round(now.temperature),
    label: weatherLabel(codeFromPhrase(now.shortForecast)),
  };
}

/** Current temperature at each town on the county map. */
export async function getCountySpots(): Promise<TownSpot[]> {
  const names = Object.keys(forecastTowns) as TownName[];
  return Promise.all(
    names.map(async (town) => {
      const hit = spotCache.get(town);
      if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.value;
      const place = forecastTowns[town];
      try {
        const spot = await spotFromNws(town);
        spotCache.set(town, { at: Date.now(), value: spot });
        return spot;
      } catch {
        return (
          hit?.value ?? {
            town,
            latitude: place.latitude,
            longitude: place.longitude,
            temp: null,
            label: '',
          }
        );
      }
    }),
  );
}

const forecastPending = new Map<TownName, Promise<Forecast | null>>();

async function loadForecast(town: TownName): Promise<Forecast | null> {
  const hit = cache.get(town);
  // NWS first: Open-Meteo is often unreachable from Cloudflare Workers.
  for (const loader of [forecastFromNws, forecastFromOpenMeteo]) {
    try {
      const forecast = await loader(town);
      cache.set(town, { at: Date.now(), value: forecast });
      return forecast;
    } catch {
      /* try the next source */
    }
  }
  return hit?.value ?? null;
}

export function getForecast(town: TownName): Promise<Forecast | null> {
  const hit = cache.get(town);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return Promise.resolve(hit.value);
  const existing = forecastPending.get(town);
  if (existing) return existing;
  const pending = loadForecast(town).finally(() => {
    forecastPending.delete(town);
  });
  forecastPending.set(town, pending);
  return pending;
}

/** Alerts already in memory. Starts a refresh when the cache is cold, and does not wait on it. */
export function peekAlerts(): WeatherAlert[] | null {
  const fresh = alertCache && Date.now() - alertCache.at < 10 * 60 * 1000;
  if (!fresh) void getAlerts();
  return fresh ? alertCache!.value : null;
}

export async function getAlerts(): Promise<WeatherAlert[] | null> {
  if (alertCache && Date.now() - alertCache.at < 10 * 60 * 1000) return alertCache.value;
  try {
    const response = await fetch('https://api.weather.gov/alerts/active?zone=TXC021', {
      headers: nwsHeaders,
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return alertCache?.value ?? null;
    const data = await response.json();
    const alerts: WeatherAlert[] = (data.features ?? []).slice(0, 6).map((feature: { properties: WeatherAlert & { ends?: string } }) => ({
      event: feature.properties.event,
      headline: feature.properties.headline,
      severity: feature.properties.severity,
      ends: feature.properties.ends ?? null,
    }));
    alertCache = { at: Date.now(), value: alerts };
    return alerts;
  } catch {
    return alertCache?.value ?? null;
  }
}
