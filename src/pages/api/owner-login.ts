import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { emailLooksOk, normalizeEmail, ownerLoginRedirect } from '../../lib/ownerAuth';
import { ownerLinkMessage, sendOwnerMail } from '../../lib/ownerMail';
import { beginMagicLink, magicLinkFor } from '../../lib/ownerStore';
import type { AlertEmailBinding } from '../../lib/stripeWebhook';

export const prerender = false;

function samePage() {
  return new Response(null, { status: 303, headers: { Location: '/owner?check=1' } });
}

export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData().catch(() => null);
  if (!form || String(form.get('company') || '')) return samePage();
  const email = normalizeEmail(String(form.get('email') || ''));
  const ip = request.headers.get('cf-connecting-ip') || '';
  const emailOk = emailLooksOk(email);
  let token = '';
  if (emailOk) {
    try {
      token = await beginMagicLink(email, ip);
    } catch (error) {
      console.error('owner login failed', error instanceof Error ? error.message : 'save');
    }
  }
  if (token) {
    const message = ownerLinkMessage(magicLinkFor(token));
    message.to = email;
    const sent = await sendOwnerMail((env as { OWNER_EMAIL?: AlertEmailBinding }).OWNER_EMAIL, message);
    if (!sent) return new Response(null, { status: 303, headers: { Location: ownerLoginRedirect(false) } });
  }
  return samePage();
};
