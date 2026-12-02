import { newsletterDailyTagId, newsletterFormId, newsletterWeeklyTagId, siteUrl } from '../data/site.ts';

export type NewsletterList = 'daily' | 'weekly';

export type NewsletterFields = {
  email_address?: string;
  email?: string;
  list?: string;
  from?: string;
  bastro_hp?: string;
  tags?: string[];
};

export type NewsletterSubmission =
  | { skip: true }
  | { skip: false; email: string; list: NewsletterList; tagIds: number[]; referrer: string };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function newsletterList(value: unknown): NewsletterList {
  return value === 'daily' ? 'daily' : 'weekly';
}

export function newsletterTagIds(list: NewsletterList, extra: number[]) {
  const cadence = list === 'daily' ? newsletterDailyTagId : newsletterWeeklyTagId;
  const ids = [cadence, ...extra.filter((id) => Number.isInteger(id) && id > 0 && id !== cadence)];
  return [...new Set(ids)];
}

export function parseNewsletterFields(fields: NewsletterFields): NewsletterSubmission {
  if ((fields.bastro_hp || '').trim()) return { skip: true };
  const email = (fields.email_address || fields.email || '').trim().toLowerCase();
  const list = newsletterList(fields.list);
  const extra = (fields.tags || []).map((item) => Number(item)).filter((id) => Number.isInteger(id) && id > 0);
  const from = (fields.from || '').trim();
  const referrer = /^\/[A-Za-z0-9/_-]{0,180}$/.test(from) ? new URL(from, siteUrl).toString() : siteUrl;
  return { skip: false, email, list, tagIds: newsletterTagIds(list, extra), referrer };
}

export function emailOk(value: string) {
  return emailPattern.test(value);
}

type KitResult = { ok: true; state: string } | { ok: false; error: 'config' | 'email' | 'send' };

const kitOk = new Set([200, 201, 202]);

function subscriberOf(body: unknown) {
  if (!body || typeof body !== 'object') return { id: 0, state: '' };
  const subscriber = (body as { subscriber?: { id?: unknown; state?: unknown } }).subscriber;
  const id = Number(subscriber?.id);
  return {
    id: Number.isInteger(id) && id > 0 ? id : 0,
    state: typeof subscriber?.state === 'string' ? subscriber.state : '',
  };
}

/** Kit's error text can echo the address. Keep the status, drop the address and the key. */
export function kitLogLine(step: string, status: number, text: string) {
  const safe = text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/[\r\n]+/g, ' ')
    .slice(0, 400);
  return `newsletter kit ${step} ${status} ${safe}`;
}

function kitFailure(status: number): 'config' | 'send' {
  return status === 401 || status === 403 ? 'config' : 'send';
}

async function kitPost(url: string, apiKey: string, body: string, fetchImpl: typeof fetch) {
  const response = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'X-Kit-Api-Key': apiKey,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body,
  });
  const text = await response.text().catch(() => '');
  return { status: response.status, text };
}

/**
 * Kit's form endpoint only accepts an address that is already a subscriber.
 * Create (or update) the person first, add them to the form, then apply tags.
 * The API key never leaves the server and is never logged.
 */
export async function subscribeNewsletter(
  input: { email: string; list: NewsletterList; tagIds: number[]; referrer: string },
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<KitResult> {
  const key = apiKey.trim();
  const email = input.email.trim().toLowerCase();
  if (!emailOk(email)) return { ok: false, error: 'email' };
  if (!key) return { ok: false, error: 'config' };

  let created: { status: number; text: string };
  try {
    created = await kitPost('https://api.kit.com/v4/subscribers', key, JSON.stringify({ email_address: email }), fetchImpl);
  } catch {
    console.error('newsletter kit create failed before a response');
    return { ok: false, error: 'send' };
  }
  if (!kitOk.has(created.status)) {
    console.error(kitLogLine('create', created.status, created.text));
    return { ok: false, error: kitFailure(created.status) };
  }
  let subscriber = { id: 0, state: '' };
  try {
    subscriber = subscriberOf(JSON.parse(created.text || 'null'));
  } catch {
    subscriber = { id: 0, state: '' };
  }
  if (!subscriber.id) {
    console.error(kitLogLine('create', created.status, 'response had no subscriber id'));
    return { ok: false, error: 'send' };
  }

  let joined: { status: number; text: string };
  try {
    joined = await kitPost(
      `https://api.kit.com/v4/forms/${newsletterFormId}/subscribers/${subscriber.id}`,
      key,
      JSON.stringify({ referrer: input.referrer }),
      fetchImpl,
    );
  } catch {
    console.error('newsletter kit form failed before a response');
    return { ok: false, error: 'send' };
  }
  if (!kitOk.has(joined.status)) {
    console.error(kitLogLine('form', joined.status, joined.text));
    return { ok: false, error: kitFailure(joined.status) };
  }

  for (const tagId of input.tagIds) {
    try {
      const tagged = await kitPost(`https://api.kit.com/v4/tags/${tagId}/subscribers/${subscriber.id}`, key, '{}', fetchImpl);
      if (!kitOk.has(tagged.status)) {
        console.error(kitLogLine(`tag ${tagId}`, tagged.status, tagged.text));
        return { ok: false, error: kitFailure(tagged.status) };
      }
    } catch {
      console.error(`newsletter kit tag ${tagId} failed before a response`);
      return { ok: false, error: 'send' };
    }
  }
  return { ok: true, state: subscriber.state };
}
