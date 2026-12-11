import type { APIRoute } from 'astro';
import { verifyTurnstile } from '../../lib/directoryClaim';
import type { PressEmailBinding } from '../../lib/pressRelease';
import {
  maxReportFiles,
  overLimit,
  parseReport,
  reportEmailLimit,
  reportEmailWindowMs,
  reportIpLimit,
  reportIpWindowMs,
  reportMessage,
  reportSubject,
} from '../../lib/report';
import { addHit, claimUploads, countHits, saveSubmission, submissionBucket, submissionDb } from '../../lib/reportStore';
import { turnstileKeys } from '../../lib/turnstileKeys';
import { env } from 'cloudflare:workers';

export const prerender = false;

function bounce(location: string) {
  return new Response(null, { status: 303, headers: { Location: location, 'cache-control': 'no-store' } });
}

function ipOf(request: Request) {
  return request.headers.get('cf-connecting-ip') || '';
}

export const POST: APIRoute = async ({ request }) => {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > 30_000) return bounce('/report?error=form');
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return bounce('/report?error=form');
  }
  const input: Record<string, string> = {};
  const keys: string[] = [];
  for (const [key, value] of form.entries()) {
    if (typeof value !== 'string') continue;
    if (key === 'file_key') keys.push(value);
    else input[key] = value;
  }
  const parsed = parseReport(input);
  if (parsed.honeypot) return bounce('/report?sent=1');
  if (!parsed.ok) return bounce(`/report?error=${encodeURIComponent(parsed.error)}`);
  if (keys.length > maxReportFiles) return bounce('/report?error=files');
  if (!submissionDb() || !submissionBucket()) return bounce('/report?error=store');
  const ip = ipOf(request);
  const passed = await verifyTurnstile(parsed.report.token, turnstileKeys().secret, ip);
  if (!passed) return bounce('/report?error=turnstile');
  const now = Date.now();
  const ipSubject = await reportSubject(ip || 'unknown');
  const emailSubject = await reportSubject(parsed.report.email);
  const ipHits = await countHits('submit-ip', ipSubject, new Date(now - reportIpWindowMs).toISOString());
  const emailHits = await countHits('submit-email', emailSubject, new Date(now - reportEmailWindowMs).toISOString());
  if (ipHits === null || emailHits === null) return bounce('/report?error=store');
  if (overLimit(ipHits, reportIpLimit) || overLimit(emailHits, reportEmailLimit)) return bounce('/report?error=rate');
  const files = keys.length ? await claimUploads(keys, ipSubject, new Date(now - reportIpWindowMs).toISOString()) : [];
  if (files === null) return bounce('/report?error=files');
  const id = await saveSubmission(parsed.report, files);
  if (!id) return bounce('/report?error=store');
  const at = new Date().toISOString();
  await addHit('submit-ip', ipSubject, at);
  await addHit('submit-email', emailSubject, at);
  const binding = (env as { PRESS_EMAIL?: PressEmailBinding }).PRESS_EMAIL;
  if (binding && typeof binding.send === 'function') {
    try {
      await binding.send(reportMessage(parsed.report, id));
    } catch (error) {
      console.error('report mail failed', error instanceof Error ? error.message : 'send');
    }
  } else {
    console.error('report mail skipped: PRESS_EMAIL binding missing');
  }
  return bounce('/report?sent=1');
};
