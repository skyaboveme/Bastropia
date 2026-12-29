import type { APIRoute } from 'astro';
import { handleSend } from '../../../lib/push';
import { pushAdminToken, pushDeskKey, pushPrivateKey, pushPublicKey, pushStoreFromEnv, pushSubject } from '../../../lib/pushStore';

export const prerender = false;

export const POST: APIRoute = async ({ request }) =>
  handleSend(
    request,
    pushStoreFromEnv(),
    [pushDeskKey(), pushAdminToken()],
    pushPrivateKey(),
    pushPublicKey(),
    pushSubject(),
  );
