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

function subscriberOf(body: unknown) {
  if (!body || typeof body !== 'object') return { id: 0, state: '' };
  const subscriber = (body as { subscriber?: { id?: unknown; state?: unknown } }).subscriber;
  const id = Number(subscriber?.id);
  return {
    id: Number.isInteger(id) && id > 0 ? id : 0,
    state: typeof subscriber?.state === 'string' ? subscriber.state : '',
  };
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
  return response;
}

/** Subscribe through the Kit form, then apply the cadence tag and any extra tags. The API key never leaves the server. */
export async function subscribeNewsletter(
  input: { email: string; list: NewsletterList; tagIds: number[]; referrer: string },
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<KitResult> {
  const key = apiKey.trim();
  const email = input.email.trim().toLowerCase();
  if (!emailOk(email)) return { ok: false, error: 'email' };
  if (!key) return { ok: false, error: 'config' };
  let created: Response;
  try {
    created = await kitPost(
      `https://api.kit.com/v4/forms/${newsletterFormId}/subscribers`,
      key,
      JSON.stringify({ email_address: email, referrer: input.referrer }),
      fetchImpl,
    );
  } catch {
    return { ok: false, error: 'send' };
  }
  if (created.status !== 200 && created.status !== 201 && created.status !== 202) return { ok: false, error: 'send' };
  const subscriber = subscriberOf(await created.json().catch(() => null));
  for (const tagId of input.tagIds) {
    const url = subscriber.id
      ? `https://api.kit.com/v4/tags/${tagId}/subscribers/${subscriber.id}`
      : `https://api.kit.com/v4/tags/${tagId}/subscribers`;
    const body = subscriber.id ? '{}' : JSON.stringify({ email_address: email });
    try {
      const tagged = await kitPost(url, key, body, fetchImpl);
      if (tagged.status !== 200 && tagged.status !== 201 && tagged.status !== 202) return { ok: false, error: 'send' };
    } catch {
      return { ok: false, error: 'send' };
    }
  }
  return { ok: true, state: subscriber.state };
}
