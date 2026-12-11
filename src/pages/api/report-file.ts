import type { APIRoute } from 'astro';
import { deskAuthorized } from '../../lib/auth';
import { readSubmissionFile, submissionBucket } from '../../lib/reportStore';

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies }) => {
  const url = new URL(request.url);
  if (!deskAuthorized(url.hostname, cookies.get('bastropia_desk')?.value)) {
    return new Response('Unauthorized', { status: 401 });
  }
  const file = await readSubmissionFile(url.searchParams.get('id') || '');
  const bucket = submissionBucket();
  if (!file || !bucket) return new Response('Not found', { status: 404 });
  const preferClean = url.searchParams.get('clean') === '1' && file.clean_key;
  const object = await bucket.get(preferClean ? file.clean_key : file.r2_key);
  if (!object?.body) return new Response('Not found', { status: 404 });
  return new Response(object.body, {
    headers: {
      'content-type': file.content_type || 'application/octet-stream',
      'cache-control': 'private, no-store',
      'content-disposition': 'inline',
    },
  });
};
