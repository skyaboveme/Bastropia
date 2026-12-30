import type { APIRoute } from 'astro';
import { pushAlertsReady, pushPublicKey } from '../../../lib/pushStore';

export const prerender = false;

export const GET: APIRoute = async () => {
  const ready = pushAlertsReady();
  return new Response(JSON.stringify({ ok: ready, publicKey: ready ? pushPublicKey() : '' }), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
};
