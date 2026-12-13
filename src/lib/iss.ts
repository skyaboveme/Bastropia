import { twoline2satrec, propagate, gstime, eciToEcf, ecfToLookAngles, degreesToRadians, radiansToDegrees } from 'satellite.js';
import { sunAltitude } from './sky.ts';

const BASTROP = {
  longitude: degreesToRadians(-97.3153),
  latitude: degreesToRadians(30.1105),
  height: 0.15,
};

export type IssPass = {
  start: Date;
  peak: Date;
  end: Date;
  maxElevation: number;
};

type Cache = { at: number; lines: [string, string] | null };
let cache: Cache = { at: 0, lines: null };

async function tle(now: number) {
  if (cache.lines && now - cache.at < 6 * 60 * 60 * 1000) return cache.lines;
  const response = await fetch('https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=json', {
    signal: AbortSignal.timeout(2500),
    headers: { accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`CelesTrak ${response.status}`);
  const rows = await response.json() as { OBJECT_NAME?: string; TLE_LINE1?: string; TLE_LINE2?: string }[];
  const iss = rows.find((row) => /ISS/i.test(row.OBJECT_NAME || '') && row.TLE_LINE1 && row.TLE_LINE2);
  if (!iss?.TLE_LINE1 || !iss.TLE_LINE2) throw new Error('ISS TLE missing');
  cache = { at: now, lines: [iss.TLE_LINE1, iss.TLE_LINE2] };
  return cache.lines;
}

export async function issPasses(now = new Date()): Promise<{ passes: IssPass[]; note: string }> {
  try {
    const lines = await tle(now.getTime());
    const satrec = twoline2satrec(lines[0], lines[1]);
    const step = 30 * 1000;
    const horizon = 36 * 60 * 60 * 1000;
    const passes: IssPass[] = [];
    let open: IssPass | null = null;
    for (let offset = 0; offset <= horizon; offset += step) {
      const at = new Date(now.getTime() + offset);
      const pv = propagate(satrec, at);
      if (!pv?.position || typeof pv.position === 'boolean') {
        open = null;
        continue;
      }
      const gmst = gstime(at);
      const ecf = eciToEcf(pv.position, gmst);
      const look = ecfToLookAngles(BASTROP, ecf);
      const elevation = radiansToDegrees(look.elevation);
      const dark = sunAltitude(at) < -6;
      const visible = elevation >= 10 && dark;
      if (visible) {
        if (!open) open = { start: at, peak: at, end: at, maxElevation: elevation };
        else {
          open.end = at;
          if (elevation > open.maxElevation) {
            open.maxElevation = elevation;
            open.peak = at;
          }
        }
      } else if (open) {
        passes.push(open);
        open = null;
        if (passes.length >= 6) break;
      }
    }
    if (open && passes.length < 6) passes.push(open);
    return {
      passes,
      note: passes.length
        ? 'Visible passes are at least 10° up while the Sun is below civil twilight. Times can shift as the orbit is updated.'
        : 'No bright ISS pass turned up in the next 36 hours with this orbit file.',
    };
  } catch {
    return {
      passes: [],
      note: 'The ISS orbit file did not load. NASA’s Spot the Station page still lists Bastrop passes.',
    };
  }
}
