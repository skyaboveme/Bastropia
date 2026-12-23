/**
 * Google service-account auth for the Analytics Data API.
 * Signs the JWT with Web Crypto so this runs in the Cloudflare Workers runtime.
 * No Node-only Google libraries.
 */

export const GA_READONLY_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

export type GoogleServiceAccount = {
  client_email: string;
  private_key: string;
  token_uri?: string;
};

export function parseServiceAccountJson(raw: string | undefined | null): GoogleServiceAccount | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<GoogleServiceAccount>;
    const email = typeof parsed.client_email === 'string' ? parsed.client_email.trim() : '';
    const key = typeof parsed.private_key === 'string' ? parsed.private_key.trim() : '';
    if (!email || !key.includes('BEGIN') || !key.includes('PRIVATE KEY')) return null;
    return {
      client_email: email,
      private_key: key,
      token_uri: typeof parsed.token_uri === 'string' && parsed.token_uri.trim() ? parsed.token_uri.trim() : GOOGLE_TOKEN_URL,
    };
  } catch {
    return null;
  }
}

function pemToPkcs8(pem: string) {
  const body = pem
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

function bytesToBase64Url(bytes: ArrayBuffer | Uint8Array) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < view.length; i += 1) binary += String.fromCharCode(view[i]!);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function textToBase64Url(value: string) {
  return bytesToBase64Url(new TextEncoder().encode(value));
}

export async function signServiceAccountJwt(
  account: GoogleServiceAccount,
  nowSeconds = Math.floor(Date.now() / 1000),
  lifetimeSeconds = 3600,
) {
  const header = textToBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = textToBase64Url(
    JSON.stringify({
      iss: account.client_email,
      scope: GA_READONLY_SCOPE,
      aud: account.token_uri || GOOGLE_TOKEN_URL,
      iat: nowSeconds,
      exp: nowSeconds + lifetimeSeconds,
    }),
  );
  const unsigned = `${header}.${claim}`;
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToPkcs8(account.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, new TextEncoder().encode(unsigned));
  return `${unsigned}.${bytesToBase64Url(signature)}`;
}

export async function fetchGoogleAccessToken(
  account: GoogleServiceAccount,
  fetcher: typeof fetch = fetch,
  timeoutMs = 5000,
) {
  const assertion = await signServiceAccountJwt(account);
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });
  const response = await fetcher(account.token_uri || GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`Google token ${response.status}`);
  const data = (await response.json()) as { access_token?: string };
  if (!data.access_token) throw new Error('Google token missing');
  return data.access_token;
}
