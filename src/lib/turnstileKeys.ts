import { env } from 'cloudflare:workers';

function first(values: Array<string | undefined>) {
  for (const value of values) {
    const text = (value || '').trim();
    if (text) return text;
  }
  return '';
}

/** Site key is public. Secret stays on the server. Both are unset until Steve adds them. */
export function turnstileKeys() {
  const worker = env as { TURNSTILE_SITE_KEY?: string; TURNSTILE_SECRET_KEY?: string };
  return {
    site: first([worker.TURNSTILE_SITE_KEY, process.env.TURNSTILE_SITE_KEY]),
    secret: first([worker.TURNSTILE_SECRET_KEY, process.env.TURNSTILE_SECRET_KEY]),
  };
}
