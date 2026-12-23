/** Decorative banner art for the current-conditions card. */
export const weatherGraphicKinds = [
  'clear-day',
  'clear-night',
  'partly-day',
  'partly-night',
  'cloudy',
  'fog',
  'rain',
  'storm',
  'snow',
  'freeze',
  'wind',
] as const;

export type WeatherGraphicKind = (typeof weatherGraphicKinds)[number];

export type WeatherGraphicInput = {
  code: number;
  isDay?: boolean;
  wind?: number;
  temp?: number;
};

const WINDY_MPH = 20;
const FREEZE_F = 32;

function isStorm(code: number) {
  return code >= 95;
}

function isSnow(code: number) {
  return (code >= 71 && code <= 77) || (code >= 83 && code <= 86);
}

function isRain(code: number) {
  return (code >= 51 && code <= 67) || (code >= 80 && code <= 82);
}

function isFog(code: number) {
  return code >= 4 && code <= 48;
}

function isCloudy(code: number) {
  return code === 3;
}

function isPartly(code: number) {
  return code === 2 || code > 86;
}

/**
 * Pick the banner graphic from the current weather code, with day/night,
 * wind, and freeze as extra cues when the sky itself is dry.
 */
export function weatherGraphic(input: WeatherGraphicInput): WeatherGraphicKind {
  const code = Number.isFinite(input.code) ? input.code : 1;
  const isDay = input.isDay !== false;
  const wind = Number.isFinite(input.wind) ? Number(input.wind) : 0;
  const temp = Number.isFinite(input.temp) ? Number(input.temp) : 60;

  if (isStorm(code)) return 'storm';
  if (isSnow(code)) return 'snow';
  if (isRain(code)) return 'rain';
  if (isFog(code)) return 'fog';
  if (temp <= FREEZE_F) return 'freeze';
  if (wind >= WINDY_MPH && (code <= 3 || code > 86)) return 'wind';
  if (isCloudy(code)) return 'cloudy';
  if (isPartly(code)) return isDay ? 'partly-day' : 'partly-night';
  return isDay ? 'clear-day' : 'clear-night';
}
