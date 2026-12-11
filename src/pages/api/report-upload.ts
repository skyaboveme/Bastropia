import type { APIRoute } from 'astro';
import {
  classifyFile,
  overLimit,
  reportPartBytes,
  reportSubject,
  reportUploadLimit,
  reportIpWindowMs,
} from '../../lib/report';
import {
  addHit,
  completeUpload,
  countHits,
  insertUpload,
  newObjectKey,
  readUpload,
  submissionBucket,
  submissionDb,
} from '../../lib/reportStore';

export const prerender = false;

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function ipOf(request: Request) {
  return request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || '';
}

export const POST: APIRoute = async ({ request }) => {
  if (!submissionDb() || !submissionBucket()) return json({ ok: false, error: 'store' }, 503);
  const length = Number(request.headers.get('content-length') || 0);
  if (length > 20_000) return json({ ok: false, error: 'form' }, 413);
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'form' }, 400);
  }
  const subject = await reportSubject(ipOf(request) || 'unknown');
  const action = String(body.action || '');
  if (action === 'start') return start(body, subject);
  if (action === 'complete') return finish(body, subject);
  return json({ ok: false, error: 'form' }, 400);
};

export const PUT: APIRoute = async ({ request }) => {
  const bucket = submissionBucket();
  if (!submissionDb() || !bucket) return json({ ok: false, error: 'store' }, 503);
  const length = Number(request.headers.get('content-length') || 0);
  if (!length || length > reportPartBytes) return json({ ok: false, error: 'size' }, 413);
  const url = new URL(request.url);
  const key = url.searchParams.get('key') || '';
  const uploadId = url.searchParams.get('uploadId') || '';
  const part = Number(url.searchParams.get('part') || '');
  if (!key.startsWith('report/in/') || !uploadId || !Number.isInteger(part) || part < 1 || part > 20) {
    return json({ ok: false, error: 'form' }, 400);
  }
  const row = await readUpload(key);
  const subject = await reportSubject(ipOf(request) || 'unknown');
  if (!row || row.subject !== subject || row.upload_id !== uploadId || row.completed) return json({ ok: false, error: 'form' }, 400);
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > reportPartBytes) return json({ ok: false, error: 'size' }, 413);
  const upload = bucket.resumeMultipartUpload(key, uploadId);
  const uploaded = await upload.uploadPart(part, bytes);
  return json({ ok: true, partNumber: uploaded.partNumber, etag: uploaded.etag });
};

async function start(body: Record<string, unknown>, subject: string) {
  const bucket = submissionBucket();
  if (!bucket) return json({ ok: false, error: 'store' }, 503);
  const name = String(body.name || '').slice(0, 180);
  const type = String(body.type || '');
  const size = Number(body.size);
  const file = classifyFile(name, type, size);
  if ('error' in file) return json({ ok: false, error: file.error }, 400);
  const since = new Date(Date.now() - reportIpWindowMs).toISOString();
  const hits = await countHits('upload', subject, since);
  if (hits === null) return json({ ok: false, error: 'store' }, 503);
  if (overLimit(hits, reportUploadLimit)) return json({ ok: false, error: 'rate' }, 429);
  const key = newObjectKey();
  const created = await bucket.createMultipartUpload(key, { httpMetadata: { contentType: file.type } });
  const saved = await insertUpload({
    key,
    upload_id: created.uploadId,
    subject,
    name: name || 'upload',
    kind: file.kind,
    content_type: file.type,
    bytes: size,
    created_at: new Date().toISOString(),
  });
  if (!saved) {
    await created.abort().catch(() => undefined);
    return json({ ok: false, error: 'store' }, 503);
  }
  await addHit('upload', subject, new Date().toISOString());
  return json({ ok: true, key, uploadId: created.uploadId, partBytes: reportPartBytes });
}

async function finish(body: Record<string, unknown>, subject: string) {
  const bucket = submissionBucket();
  if (!bucket) return json({ ok: false, error: 'store' }, 503);
  const key = String(body.key || '');
  const uploadId = String(body.uploadId || '');
  const row = await readUpload(key);
  if (!row || row.subject !== subject || row.upload_id !== uploadId || row.completed) return json({ ok: false, error: 'form' }, 400);
  const parts = Array.isArray(body.parts) ? body.parts : [];
  const uploaded = parts
    .map((part) => {
      const item = part && typeof part === 'object' ? (part as { partNumber?: unknown; etag?: unknown }) : {};
      return { partNumber: Number(item.partNumber), etag: String(item.etag || '') };
    })
    .filter((part) => Number.isInteger(part.partNumber) && part.partNumber > 0 && part.etag);
  const expected = Math.ceil(row.bytes / reportPartBytes);
  if (uploaded.length !== expected) return json({ ok: false, error: 'size' }, 400);
  uploaded.sort((a, b) => a.partNumber - b.partNumber);
  const upload = bucket.resumeMultipartUpload(key, uploadId);
  await upload.complete(uploaded);
  await completeUpload(key);
  return json({ ok: true, key });
}
