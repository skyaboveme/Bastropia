import type { APIRoute } from 'astro';
import { memoriesDeskAllowed } from '../../../lib/memoriesContest';
import { parsePushNote, publishPush } from '../../../lib/push';
import { listPushRows } from '../../../lib/pushD1';
import { subscriptionKey, type PushStore, type PushSubscriptionRecord } from '../../../lib/push';
import { pushPrivateKey, pushPublicKey, pushSubject } from '../../../lib/pushStore';
import { env } from 'cloudflare:workers';

export const prerender = false;

function deskBinding() {
  try {
    return (env as { BASTROPIA_DESK_KEY?: string }).BASTROPIA_DESK_KEY;
  } catch {
    return '';
  }
}

function bounce(location: string) {
  return new Response(null, { status: 303, headers: { Location: location, 'cache-control': 'no-store' } });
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

export const POST: APIRoute = async ({ request, cookies, url }) => {
  if (!memoriesDeskAllowed(url.hostname, cookies.get('bastropia_desk')?.value, deskBinding())) {
    return bounce('/desk/alerts?error=auth');
  }
  const form = await request.formData();
  const note = parsePushNote({
    id: `desk:${Date.now()}`,
    title: String(form.get('title') || ''),
    body: String(form.get('body') || ''),
    url: String(form.get('url') || '/'),
    topic: String(form.get('topic') || 'breaking'),
  });
  if (!note) return bounce('/desk/alerts?error=note');
  const privateKey = pushPrivateKey();
  if (!privateKey) return bounce('/desk/alerts?error=config');
  const people = (await listPushRows().catch(() => [])).filter((person) =>
    note.topic === 'morning' ? person.topics.morningDaily : person.topics.breaking,
  );
  const result = await publishPush(note, memoryStore(people.map((person) => ({ id: person.id, record: person }))), {
    vapidPrivateKey: privateKey,
    vapidPublicKey: pushPublicKey(),
    vapidSubject: pushSubject(),
  });
  if (!result.ok) return bounce(`/desk/alerts?error=${result.error}`);
  const sent = result.duplicate ? 0 : result.sent;
  return bounce(`/desk/alerts?sent=${sent}`);
};
