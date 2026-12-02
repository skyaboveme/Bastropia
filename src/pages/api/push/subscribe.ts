import type { APIRoute } from 'astro';
import { handleSubscribe } from '../../../lib/push';
import { pushStoreFromEnv } from '../../../lib/pushStore';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => handleSubscribe(request, pushStoreFromEnv());
