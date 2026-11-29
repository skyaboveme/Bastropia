import { gasDate, gasMarkdown } from '../generated/gasLatest';
import { parseGasSnapshot, type GasSnapshot } from './gasPrices';

/**
 * The newest src/data/gas-prices/YYYY-MM-DD.md.
 * astro.config.mjs copies that file into src/generated/gasLatest.ts when the
 * dev server or the build starts. There is no GasBuddy request at runtime.
 */
export const gasSnapshot: GasSnapshot = parseGasSnapshot(gasMarkdown, gasDate);
