import type { APIRoute } from 'astro';
import { handleSubscribe, parseSubscription } from '../../../lib/push';
import { savePushRow } from '../../../lib/pushD1';
import { pushStoreFromEnv } from '../../../lib/pushStore';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const raw = await request.text();
  const replay = new Request(request.url, { method: 'POST', headers: request.headers, body: raw });
  const response = await handleSubscribe(replay, pushStoreFromEnv());
  if (response.ok) {
    try {
      const subscription = parseSubscription(JSON.parse(raw));
      if (subscription) await savePushRow(subscription);
    } catch (error) {
      console.error('push d1 save failed', error);
    }
  }
  return response;
};
