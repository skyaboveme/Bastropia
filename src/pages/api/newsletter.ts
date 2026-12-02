import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { readSecret } from '../../lib/claimKit';
import { parseNewsletterFields, subscribeNewsletter, type NewsletterFields } from '../../lib/newsletterSubscribe';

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

function redirect(list: string) {
  return new Response(null, {
    status: 303,
    headers: { Location: `/thanks?list=${list}`, 'cache-control': 'no-store' },
  });
}

export const POST: APIRoute = async ({ request }) => {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > 20_000) return wantsJson(request) ? json({ ok: false, error: 'send' }, 413) : redirect('weekly');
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
    return wantsJson(request) ? json({ ok: false, error: 'send' }, 400) : redirect('weekly');
  }
  const parsed = parseNewsletterFields(fields);
  const list = parsed.skip ? 'weekly' : parsed.list;
  if (parsed.skip) return wantsJson(request) ? json({ ok: true }) : redirect(list);
  const result = await subscribeNewsletter(parsed, kitKey());
  if (!result.ok) {
    if (result.error === 'config') console.warn('newsletter signup skipped because KIT_API_KEY is not set');
    const status = result.error === 'email' ? 400 : result.error === 'config' ? 503 : 502;
    return wantsJson(request) ? json({ ok: false, error: result.error }, status) : redirect(`${list}&error=${result.error}`);
  }
  return wantsJson(request) ? json({ ok: true }) : redirect(list);
};
