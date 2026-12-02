import type { APIRoute } from 'astro';
import { handleUnsubscribe } from '../../../lib/push';
import { pushStoreFromEnv } from '../../../lib/pushStore';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => handleUnsubscribe(request, pushStoreFromEnv());
