import { timingSafeEqual } from 'node:crypto';

/** directory-claimed. Do not use a newsletter tag, form, sequence, or automation. */
export const DIRECTORY_CLAIMED_TAG_ID = 26640464;

const KIT_SUBSCRIBERS = 'https://api.kit.com/v4/subscribers';
const KIT_CUSTOM_FIELDS = 'https://api.kit.com/v4/custom_fields';

export const CLAIM_KIT_FIELD_KEYS = ['business_name', 'listing_url', 'claim_url', 'town', 'category'] as const;

export type ClaimKitInput = {
  email: string;
  firstName: string;
  fields: Record<string, string>;
};

export function readSecret(binding: unknown, fromProcess: string | undefined) {
  if (typeof binding === 'string' && binding.trim()) return binding.trim();
  return (fromProcess || '').trim();
}

export function secretMatches(presented: string, secret: string) {
  if (!presented || !secret || presented.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(presented), Buffer.from(secret));
}

export function bearerMatches(header: string | null, secret: string) {
  const match = (header || '').match(/^Bearer\s+(\S+)\s*$/i);
  if (!match) return false;
  return secretMatches(match[1], secret);
}

export function kitUnknownFields(body: unknown, keys: string[]) {
  if (!body || typeof body !== 'object') return [];
  const warnings = (body as { warnings?: unknown }).warnings;
  if (!Array.isArray(warnings)) return [];
  const named = warnings.map((item) => String(item).toLowerCase());
  return keys.filter((key) => named.some((warning) => warning.includes(key.toLowerCase())));
}

/** Keys to create before a retry. A 422 that is not about fields (a bad email) creates nothing. */
export function kitFieldsToCreate(body: unknown, keys: string[], status: number) {
  if (status === 200 || status === 201 || status === 202) return kitUnknownFields(body, keys);
  if (status !== 422) return [];
  const text = JSON.stringify(body ?? '').toLowerCase();
  const mentioned = keys.filter((key) => text.includes(key.toLowerCase()));
  if (mentioned.length) return mentioned;
  if (/custom field|unknown field/.test(text)) return [...keys];
  return [];
}

function subscriberId(body: unknown) {
  if (!body || typeof body !== 'object') return 0;
  const id = (body as { subscriber?: { id?: unknown } }).subscriber?.id;
  const number = typeof id === 'number' ? id : Number(id);
  return Number.isInteger(number) && number > 0 ? number : 0;
}

function kitHeaders(apiKey: string) {
  return {
    'X-Kit-Api-Key': apiKey,
    'content-type': 'application/json',
    accept: 'application/json',
  };
}

/**
 * Upsert the owner in Kit and apply the directory-claimed tag.
 * Uses the subscribers and custom-field endpoints only. No form, sequence, or automation.
 * Unknown custom fields are created by label (the label is the key) and the upsert is retried once.
 * The API key is sent as X-Kit-Api-Key and is never written to an error or a log from here.
 */
export async function syncVerifiedClaimToKit(
  input: ClaimKitInput,
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<'ok' | 'failed'> {
  const key = apiKey.trim();
  const email = input.email.trim();
  if (!key || !email) return 'failed';
  const headers = kitHeaders(key);
  const fieldKeys = Object.keys(input.fields);
  let created = false;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response: Response;
    try {
      response = await fetchImpl(KIT_SUBSCRIBERS, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          email_address: email,
          first_name: input.firstName,
          fields: input.fields,
        }),
      });
    } catch {
      return 'failed';
    }
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    const missing = created ? [] : kitFieldsToCreate(body, fieldKeys, response.status);
    if (missing.length) {
      const made = await createFields(missing, headers, fetchImpl);
      if (!made) return 'failed';
      created = true;
      continue;
    }
    if (response.status !== 200 && response.status !== 201 && response.status !== 202) return 'failed';
    if (kitUnknownFields(body, fieldKeys).length) return 'failed';
    const id = subscriberId(body);
    if (!id) return 'failed';
    return tagSubscriber(id, headers, fetchImpl);
  }
  return 'failed';
}

async function createFields(keys: string[], headers: Record<string, string>, fetchImpl: typeof fetch) {
  for (const label of keys) {
    try {
      const response = await fetchImpl(KIT_CUSTOM_FIELDS, {
        method: 'POST',
        headers,
        body: JSON.stringify({ label }),
      });
      if (response.status !== 200 && response.status !== 201) return false;
    } catch {
      return false;
    }
  }
  return true;
}

async function tagSubscriber(id: number, headers: Record<string, string>, fetchImpl: typeof fetch) {
  try {
    const response = await fetchImpl(`https://api.kit.com/v4/tags/${DIRECTORY_CLAIMED_TAG_ID}/subscribers/${id}`, {
      method: 'POST',
      headers,
      body: '{}',
    });
    return response.status === 200 || response.status === 201 ? 'ok' : 'failed';
  } catch {
    return 'failed' as const;
  }
}
