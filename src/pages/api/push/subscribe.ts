import type { APIRoute } from 'astro';
import { handleSubscribe, parseSubscription } from '../../../lib/push';
import { savePushRow } from '../../../lib/pushD1';
import { pushStoreFromEnv } from '../../../lib/pushStore';

export const prerender = false;

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export const POST: APIRoute = async ({ request }) => {
  const raw = await request.text();
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: 'body' }, 400);
  }
  const subscription = parseSubscription(parsed);
  if (!subscription) return json({ ok: false, error: 'subscription' }, 400);

  const store = pushStoreFromEnv();
  if (store) {
    const replay = new Request(request.url, { method: 'POST', headers: request.headers, body: raw });
    const response = await handleSubscribe(replay, store);
    if (!response.ok) return response;
  }

  try {
    await savePushRow(subscription);
  } catch (error) {
    console.error('push d1 save failed', error);
    if (!store) return json({ ok: false, error: 'config' }, 503);
  }
  return json({ ok: true });
};
