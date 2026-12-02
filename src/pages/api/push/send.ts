import type { APIRoute } from 'astro';
import { handleSend } from '../../../lib/push';
import { pushAdminToken, pushPrivateKey, pushStoreFromEnv } from '../../../lib/pushStore';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => handleSend(request, pushStoreFromEnv(), pushAdminToken(), pushPrivateKey());
