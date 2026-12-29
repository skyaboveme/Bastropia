import type { APIRoute } from 'astro';
import { memoriesPhotoKeyOk } from '../../../../lib/memoriesContest';
import { memoriesGalleryApproved } from '../../../../lib/memoriesGallery';
import { getMemoriesEntry, readMemoriesPhoto } from '../../../../lib/memoriesStore';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  const id = String(params.id || '').trim();
  if (!/^[a-z0-9]+$/.test(id)) return new Response('Not found', { status: 404 });
  const entry = await getMemoriesEntry(id);
  if (!entry || !memoriesGalleryApproved(entry.gallery_approved) || !memoriesPhotoKeyOk(entry.photo_key)) {
    return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  }
  const object = await readMemoriesPhoto(entry.photo_key);
  if (!object) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  const body = object.body ?? (object.arrayBuffer ? await object.arrayBuffer() : null);
  if (!body) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  return new Response(body, {
    headers: {
      'content-type': entry.photo_type || object.httpMetadata?.contentType || 'application/octet-stream',
      'cache-control': 'public, max-age=300',
      'x-content-type-options': 'nosniff',
    },
  });
};
