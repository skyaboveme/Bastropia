/**
 * KV copy of the Texas Lottery snapshot under `lottery:latest`, in the same
 * SESSION namespace the rain and H-E-B jobs use. The hourly rain cron calls
 * refreshLottery(); /api/lottery and the homepage card read it.
 */
import {
  LOTTERY_KV_KEY,
  fetchLotterySnapshot,
  hasLotteryDraws,
  isLotterySnapshot,
  mergeLotterySnapshots,
  newerLotterySnapshot,
  type LotterySnapshot,
} from './lottery';
import { builtLottery } from './lotterySnapshot';

type KvLike = {
  get(key: string, type: 'json'): Promise<unknown>;
  put(key: string, value: string): Promise<unknown>;
};

async function kvStore(): Promise<KvLike | undefined> {
  try {
    const { sessionKv } = await import('./sessionKv');
    return sessionKv();
  } catch (error) {
    console.error('lottery kv unavailable', error);
    return undefined;
  }
}

export async function readStoredLottery(): Promise<LotterySnapshot | null> {
  try {
    const kv = await kvStore();
    if (!kv) return null;
    const value = await kv.get(LOTTERY_KV_KEY, 'json');
    return isLotterySnapshot(value) && hasLotteryDraws(value) ? value : null;
  } catch (error) {
    console.error('lottery read failed', error);
    return null;
  }
}

/** The KV copy when it is newer than this deploy, else the built-in snapshot. */
export async function currentLottery(): Promise<LotterySnapshot> {
  return newerLotterySnapshot(await readStoredLottery(), builtLottery) ?? builtLottery;
}

/** Hourly. A failed fetch leaves the last good copy in KV. Unchanged data is not rewritten. */
export async function refreshLottery(fetchImpl: typeof fetch = fetch): Promise<LotterySnapshot | null> {
  const stored = await readStoredLottery();
  const previous = newerLotterySnapshot(stored, builtLottery);
  let fresh: LotterySnapshot | null = null;
  try {
    fresh = await fetchLotterySnapshot(fetchImpl, { timeoutMs: 20_000 });
  } catch (error) {
    console.error('lottery fetch failed', error);
  }
  if (!fresh) {
    console.error('lottery refresh kept the previous copy');
    return previous;
  }
  const merged = mergeLotterySnapshots(fresh, previous);
  if (!hasLotteryDraws(merged)) return previous;
  if (stored && JSON.stringify(stored.games) === JSON.stringify(merged.games)) return stored;
  const kv = await kvStore();
  if (kv) {
    try {
      await kv.put(LOTTERY_KV_KEY, JSON.stringify(merged));
    } catch (error) {
      console.error('lottery store failed', error);
    }
  }
  return merged;
}
