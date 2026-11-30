import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { verifyTurnstile } from '../../lib/directoryClaim';
import { deliverPressRelease, parsePressRelease, type PressEmailBinding } from '../../lib/pressRelease';
import { turnstileKeys } from '../../lib/turnstileKeys';

export const prerender = false;

function bounce(location: string) {
  return new Response(null, { status: 303, headers: { Location: location } });
}

function pressEmail() {
  const worker = env as { PRESS_EMAIL?: PressEmailBinding };
  const binding = worker.PRESS_EMAIL;
  if (!binding || typeof binding.send !== 'function') return null;
  return binding;
}

export const POST: APIRoute = async ({ request }) => {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > 40_000) return bounce('/press-release?error=form');
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return bounce('/press-release?error=form');
  }
  const input: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string') input[key] = value;
  }
  const parsed = parsePressRelease(input);
  if (parsed.honeypot) return bounce('/press-release/thanks');
  if (!parsed.ok) return bounce(`/press-release?error=${encodeURIComponent(parsed.error)}`);
  const ip = request.headers.get('cf-connecting-ip') || '';
  const passed = await verifyTurnstile(parsed.token, turnstileKeys().secret, ip);
  if (!passed) return bounce('/press-release?error=turnstile');
  const sent = await deliverPressRelease(pressEmail(), parsed.release);
  if (!sent.ok) {
    console.error('press release email failed', sent.code || 'send');
    return bounce('/press-release?error=mail');
  }
  return bounce('/press-release/thanks');
};
