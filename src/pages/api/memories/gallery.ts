import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { memoriesDeskAllowed } from '../../../lib/memoriesContest';
import { setMemoriesGalleryApproved } from '../../../lib/memoriesStore';

export const prerender = false;

function deskBinding() {
  try {
    return (env as { BASTROPIA_DESK_KEY?: string }).BASTROPIA_DESK_KEY;
  } catch {
    return '';
  }
}

function bounce(location: string) {
  return new Response(null, { status: 303, headers: { Location: location, 'cache-control': 'no-store' } });
}

export const POST: APIRoute = async ({ request, cookies, url }) => {
  if (!memoriesDeskAllowed(url.hostname, cookies.get('bastropia_desk')?.value, deskBinding())) {
    return bounce('/memories/entries');
  }
  const form = await request.formData();
  const id = String(form.get('id') || '').trim();
  if (!/^[a-z0-9]+$/.test(id)) return bounce('/memories/entries?error=id');
  const approved = String(form.get('approved') || '') === '1';
  try {
    await setMemoriesGalleryApproved(id, approved);
  } catch {
    return bounce('/memories/entries?error=gallery');
  }
  return bounce('/memories/entries?saved=1');
};
