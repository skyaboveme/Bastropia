import type { APIRoute } from 'astro';
import { handleUnsubscribe } from '../../../lib/push';
import { deletePushRow } from '../../../lib/pushD1';
import { pushStoreFromEnv } from '../../../lib/pushStore';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const raw = await request.text();
  const replay = new Request(request.url, { method: 'POST', headers: request.headers, body: raw });
  const response = await handleUnsubscribe(replay, pushStoreFromEnv());
  if (response.ok) {
    try {
      const body = JSON.parse(raw) as { endpoint?: string };
      if (body.endpoint) await deletePushRow(body.endpoint);
    } catch (error) {
      console.error('push d1 delete failed', error);
    }
  }
  return response;
};
