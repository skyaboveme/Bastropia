import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const datedName = /^(\d{4}-\d{2}-\d{2})\.md$/;

/** True for a real calendar day. `2026-11-29` passes. `2026-13-01` does not. */
export function isGasDate(date) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

/**
 * Newest `YYYY-MM-DD.md` in a directory listing.
 * README and any other name are ignored. Invalid dates are ignored.
 * Weekends are not skipped here. The reporter simply does not write those files.
 */
export function pickLatestGasName(names) {
  const dates = names
    .map((name) => {
      const match = datedName.exec(name);
      return match && isGasDate(match[1]) ? match[1] : '';
    })
    .filter(Boolean)
    .sort();
  return dates.at(-1) ?? null;
}

/** The markdown and date the site should build. Throws when the folder has no dated file. */
export function readLatestGas(dir) {
  const date = pickLatestGasName(readdirSync(dir));
  if (!date) {
    throw new Error('No dated gas-price file in src/data/gas-prices. Add YYYY-MM-DD.md and rebuild.');
  }
  return { date, markdown: readFileSync(join(dir, `${date}.md`), 'utf8') };
}
