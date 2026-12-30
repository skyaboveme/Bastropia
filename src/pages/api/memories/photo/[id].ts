import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { memoriesDeskAllowed, memoriesPhotoKeyOk } from '../../../../lib/memoriesContest';
import { getMemoriesEntry, readMemoriesPhoto } from '../../../../lib/memoriesStore';

export const prerender = false;

function deskBinding() {
  try {
    return (env as { BASTROPIA_DESK_KEY?: string }).BASTROPIA_DESK_KEY;
  } catch {
    return '';
  }
}

export const GET: APIRoute = async ({ params, cookies, url }) => {
  if (!memoriesDeskAllowed(url.hostname, cookies.get('bastropia_desk')?.value, deskBinding())) {
    return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  }
  const id = String(params.id || '').trim();
  if (!/^[a-z0-9]+$/.test(id)) return new Response('Not found', { status: 404 });
  const entry = await getMemoriesEntry(id);
  if (!entry || !memoriesPhotoKeyOk(entry.photo_key)) {
    return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  }
  const object = await readMemoriesPhoto(entry.photo_key);
  if (!object) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  const body = object.body ?? (object.arrayBuffer ? await object.arrayBuffer() : null);
  if (!body) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  return new Response(body, {
    headers: {
      'content-type': entry.photo_type || object.httpMetadata?.contentType || 'application/octet-stream',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'content-disposition': `inline; filename="${entry.photo_name.replace(/"/g, '')}"`,
    },
  });
};
