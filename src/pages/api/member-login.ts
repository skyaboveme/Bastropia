import type { APIRoute } from 'astro';
import { createMemberAuth, memberAuthReady } from '../../lib/memberAuth';
import { memberTown, publicName } from '../../lib/memberGate';
import { saveSignup } from '../../lib/memberStore';
import { bumpLimit, emailLooksOk, hashToken, loginEmailLimit, normalizeEmail, rateLimited, type SqlDb } from '../../lib/ownerAuth';
import { env } from 'cloudflare:workers';

export const prerender = false;

function back(query: string) {
  return new Response(null, { status: 303, headers: { Location: `/members?${query}` } });
}

export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData().catch(() => null);
  if (!form || String(form.get('company') || '')) return back('sent=1');
  if (!memberAuthReady()) return back('error=config');
  const email = normalizeEmail(String(form.get('email') || ''));
  const first = String(form.get('first') || '').trim().slice(0, 40);
  const last = String(form.get('last') || '').trim();
  const town = memberTown(String(form.get('town') || ''));
  if (!emailLooksOk(email) || !first) return back('error=form');
  const db = (env as { DB?: SqlDb }).DB;
  if (db) {
    const hits = await bumpLimit(db, `m:${await hashToken(email)}`, new Date());
    if (rateLimited(hits, loginEmailLimit)) return back('sent=1');
  }
  const initial = last.replace(/[^A-Za-z]/g, '').charAt(0).toUpperCase();
  await saveSignup(email, first, initial, town);
  const auth = createMemberAuth(request);
  if (!auth) return back('error=config');
  try {
    await auth.api.signInMagicLink({
      body: {
        email,
        name: publicName(first, last),
        callbackURL: '/api/member-land',
      },
      headers: request.headers,
    });
  } catch (error) {
    console.error('member magic link failed', error instanceof Error ? error.message : 'send');
    return back('error=mail');
  }
  return back('sent=1');
};
