import { loadBreakingTexas } from './breakingTexasLoad';
import { publishPush, subscriptionKey, type PushStore, type PushSubscriptionRecord } from './push';
import { nwsWarnings, underHourlyCap, urgentBreaking, COUNTY_ZONES, type PushCandidate } from './pushAlerts';
import { alreadySentAlert, listPushRows, markAlertSent, pushDb, recentSendStamps } from './pushD1';
import { pushPrivateKey } from './pushStore';

const NWS_HEADERS = {
  accept: 'application/geo+json',
  'user-agent': 'Bastropia/1.0 (+https://bastropia.com; contact: howdy@bastropia.com)',
};

async function countyWarnings(fetchImpl: typeof fetch) {
  const lists = await Promise.all(
    COUNTY_ZONES.map(async (zone) => {
      const response = await fetchImpl(`https://api.weather.gov/alerts/active?zone=${zone}`, {
        headers: NWS_HEADERS,
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return [];
      const body = (await response.json()) as {
        features?: { id?: string; properties?: { event?: string; headline?: string; areaDesc?: string } }[];
      };
      return body.features ?? [];
    }),
  );
  return nwsWarnings(lists.flat());
}

function memoryStore(rows: { id: string; record: PushSubscriptionRecord }[]): PushStore {
  const map = new Map(rows.map((row) => [subscriptionKey(row.id), JSON.stringify(row.record)]));
  return {
    async get(key) {
      return map.get(key) ?? null;
    },
    async put() {},
    async delete(key) {
      map.delete(key);
    },
    async list() {
      return [...map.keys()];
    },
  };
}

export async function runWeatherPush(now = Date.now(), fetchImpl: typeof fetch = fetch) {
  const db = pushDb();
  const privateKey = pushPrivateKey();
  if (!db || !privateKey) return { ok: false as const, reason: 'config' as const };
  let warnings: PushCandidate[] = [];
  try {
    warnings = await countyWarnings(fetchImpl);
  } catch (error) {
    console.error('nws push read failed', error);
  }
  let breaking: PushCandidate[] = [];
  try {
    const stories = await loadBreakingTexas(now, fetchImpl);
    breaking = urgentBreaking(stories.map((story) => ({ title: story.title, href: story.url })));
  } catch (error) {
    console.error('breaking push read failed', error);
  }
  const notes = [...warnings, ...breaking];
  if (!notes.length) return { ok: true as const, sent: 0, notes: 0 };
  const people = await listPushRows();
  const since = new Date(now - 60 * 60 * 1000).toISOString();
  let sent = 0;
  for (const note of notes) {
    const eligible: { id: string; record: PushSubscriptionRecord }[] = [];
    for (const person of people) {
      if (await alreadySentAlert(note.id, person.id)) continue;
      if (person.topics && person.topics.breaking === false) continue;
      const stamps = await recentSendStamps(person.id, since);
      if (!underHourlyCap(stamps, now)) continue;
      eligible.push({ id: person.id, record: person });
    }
    if (!eligible.length) continue;
    const result = await publishPush(note, memoryStore(eligible), { vapidPrivateKey: privateKey, fetchImpl });
    if (!result.ok || result.duplicate) continue;
    const sentAt = new Date(now).toISOString();
    if (result.sent > 0) {
      for (const person of eligible) await markAlertSent(note.id, person.id, sentAt);
      sent += result.sent;
    }
  }
  return { ok: true as const, sent, notes: notes.length };
}
