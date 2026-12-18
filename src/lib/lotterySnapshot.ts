/**
 * The Texas Lottery snapshot baked into this deploy. astro.config.mjs writes
 * src/generated/lotteryLatest.json from texaslottery.com when the build starts
 * and falls back to src/data/lottery-fallback.json. The newer of the two wins.
 */
import built from '../generated/lotteryLatest.json';
import fallback from '../data/lottery-fallback.json';
import { isLotterySnapshot, newerLotterySnapshot, type LotterySnapshot } from './lottery';

const saved = fallback as unknown as LotterySnapshot;

export const builtLottery: LotterySnapshot =
  newerLotterySnapshot(isLotterySnapshot(built) ? built : null, isLotterySnapshot(saved) ? saved : null) ?? saved;
