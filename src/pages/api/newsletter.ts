import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { readSecret } from '../../lib/claimKit';
import { parseNewsletterFields, subscribeNewsletter, type NewsletterFields } from '../../lib/newsletterSubscribe';
import { grantFeaturedCompForEmail, type OfferDb } from '../../lib/featuredCompOffer';

export const prerender = false;

function kitKey() {
  let apiKey = '';
  let apiSecret = '';
  try {
    const bag = env as { KIT_API_KEY?: string; KIT_API_SECRET?: string };
    apiKey = typeof bag.KIT_API_KEY === 'string' ? bag.KIT_API_KEY : '';
    apiSecret = typeof bag.KIT_API_SECRET === 'string' ? bag.KIT_API_SECRET : '';
  } catch {
    /* Local preview has no Workers binding. */
  }
  return readSecret(apiKey, process.env.KIT_API_KEY) || readSecret(apiSecret, process.env.KIT_API_SECRET);
}

function wantsJson(request: Request) {
  return (request.headers.get('accept') || '').includes('application/json');
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function listParam(value: string) {
  return value === 'daily' || value === 'weekly' ? value : '';
}

function redirect(location: string) {
  return new Response(null, {
    status: 303,
    headers: { Location: location, 'cache-control': 'no-store' },
  });
}

function thanksLocation(kind: '' | 'newsletter', error = '', list = '') {
  if (error) return `/thanks?error=${encodeURIComponent(error)}`;
  if (kind !== 'newsletter') return '/thanks';
  const query = new URLSearchParams({ kind: 'newsletter' });
  if (list) query.set('list', list);
  return `/thanks?${query}`;
}

export const POST: APIRoute = async ({ request }) => {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > 20_000) return wantsJson(request) ? json({ ok: false, error: 'send' }, 413) : redirect(thanksLocation('', 'send'));
  let fields: NewsletterFields = {};
  try {
    const form = await request.formData();
    const tags = form.getAll('tags[]').filter((item): item is string => typeof item === 'string');
    fields = {
      email_address: typeof form.get('email_address') === 'string' ? String(form.get('email_address')) : '',
      list: typeof form.get('list') === 'string' ? String(form.get('list')) : '',
      from: typeof form.get('from') === 'string' ? String(form.get('from')) : '',
      bastro_hp: typeof form.get('bastro_hp') === 'string' ? String(form.get('bastro_hp')) : '',
      tags,
    };
  } catch {
    return wantsJson(request) ? json({ ok: false, error: 'send' }, 400) : redirect(thanksLocation('', 'send'));
  }
  const parsed = parseNewsletterFields(fields);
  const list = listParam(typeof fields.list === 'string' ? fields.list : '');
  if (parsed.skip) return wantsJson(request) ? json({ ok: true }) : redirect(thanksLocation(''));
  const result = await subscribeNewsletter(parsed, kitKey());
  if (!result.ok) {
    if (result.error === 'config') console.warn('newsletter signup skipped because KIT_API_KEY is not set');
    const status = result.error === 'email' ? 400 : result.error === 'config' ? 503 : 502;
    return wantsJson(request) ? json({ ok: false, error: result.error }, status) : redirect(thanksLocation('', result.error));
  }
  const db = (env as { DB?: OfferDb }).DB;
  if (db) {
    await grantFeaturedCompForEmail(db, parsed.email, {
      now: new Date().toISOString(),
      kitKey: kitKey(),
    }).catch(() => []);
  }
  return wantsJson(request) ? json({ ok: true, kind: 'newsletter', list }) : redirect(thanksLocation('newsletter', '', list));
};
