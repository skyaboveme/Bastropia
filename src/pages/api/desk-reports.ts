import type { APIRoute } from 'astro';
import { deskAuthorized } from '../../lib/auth';
import { isReportStatus, stripPhotoMetadata } from '../../lib/report';
import { listSubmissionFiles, markFileClean, submissionBucket, updateSubmission } from '../../lib/reportStore';

export const prerender = false;

function bounce(location: string) {
  return new Response(null, { status: 303, headers: { Location: location, 'cache-control': 'no-store' } });
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const url = new URL(request.url);
  if (!deskAuthorized(url.hostname, cookies.get('bastropia_desk')?.value)) return bounce('/desk/reports?error=auth');
  const form = await request.formData();
  const id = String(form.get('id') || '');
  const action = String(form.get('action') || '');
  if (!id.startsWith('RPT-')) return bounce('/desk/reports?error=form');
  if (action === 'credit') {
    const credit = String(form.get('credit_name') || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    await updateSubmission(id, { creditName: credit });
    return bounce('/desk/reports?saved=1');
  }
  if (!isReportStatus(action)) return bounce('/desk/reports?error=form');
  if (action === 'approved' || action === 'published') {
    const blocked = await stripPhotos(id);
    if (action === 'published' && blocked) return bounce('/desk/reports?error=exif');
  }
  await updateSubmission(id, { status: action });
  return bounce('/desk/reports?saved=1');
};

async function stripPhotos(submissionId: string) {
  const bucket = submissionBucket();
  const files = await listSubmissionFiles(submissionId);
  let blocked = false;
  for (const file of files) {
    if (file.kind !== 'photo') continue;
    if (file.exif_stripped) continue;
    if (!bucket) {
      blocked = true;
      continue;
    }
    const object = await bucket.get(file.r2_key);
    if (!object) {
      blocked = true;
      continue;
    }
    const bytes = new Uint8Array(await object.arrayBuffer());
    const cleaned = stripPhotoMetadata(bytes, file.content_type);
    if ('error' in cleaned) {
      blocked = true;
      continue;
    }
    const cleanKey = `report/clean/${file.id}`;
    await bucket.put(cleanKey, cleaned.bytes, { httpMetadata: { contentType: file.content_type } });
    await markFileClean(file.id, cleanKey);
  }
  const after = await listSubmissionFiles(submissionId);
  return blocked || after.some((file) => file.kind === 'photo' && !file.exif_stripped);
}
