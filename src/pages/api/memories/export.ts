import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { memoriesCsv, memoriesDeskAllowed } from '../../../lib/memoriesContest';
import { listMemoriesEntries } from '../../../lib/memoriesStore';

export const prerender = false;

function deskBinding() {
  try {
    return (env as { BASTROPIA_DESK_KEY?: string }).BASTROPIA_DESK_KEY;
  } catch {
    return '';
  }
}

export const GET: APIRoute = async ({ cookies, url }) => {
  if (!memoriesDeskAllowed(url.hostname, cookies.get('bastropia_desk')?.value, deskBinding())) {
    return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  }
  const rows = await listMemoriesEntries();
  return new Response(memoriesCsv(rows), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'cache-control': 'private, no-store',
      'content-disposition': 'attachment; filename="bastropia-memories-entries.csv"',
    },
  });
};
