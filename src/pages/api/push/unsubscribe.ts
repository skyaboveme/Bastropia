import type { APIRoute } from 'astro';
import { handleUnsubscribe } from '../../../lib/push';
import { deletePushRow } from '../../../lib/pushD1';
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
  const store = pushStoreFromEnv();
  if (store) {
    const replay = new Request(request.url, { method: 'POST', headers: request.headers, body: raw });
    const response = await handleUnsubscribe(replay, store);
    if (!response.ok) return response;
  }
  try {
    const body = JSON.parse(raw) as { endpoint?: string };
    if (typeof body.endpoint === 'string') await deletePushRow(body.endpoint);
    else if (!store) return json({ ok: false, error: 'subscription' }, 400);
  } catch (error) {
    console.error('push d1 delete failed', error);
    if (!store) return json({ ok: false, error: 'config' }, 503);
  }
  return json({ ok: true });
};
