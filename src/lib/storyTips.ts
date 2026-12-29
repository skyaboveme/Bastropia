export const STORY_TIP_RATE_LIMIT = 6;
export const STORY_TIP_RATE_WINDOW_MS = 60 * 60 * 1000;
export const STORY_TIP_MESSAGE_MIN = 12;
export const STORY_TIP_MESSAGE_MAX = 1500;

export type StoryTipKind = 'tip' | 'correction';

export type StoryTipFields = {
  kind: StoryTipKind;
  message: string;
  name: string;
  email: string;
  storySlug: string;
  token: string;
};

export type StoryTipParse =
  | { honeypot: true }
  | { honeypot: false; ok: false; error: string }
  | { honeypot: false; ok: true; fields: StoryTipFields };

export type StoryTipRow = {
  id: string;
  created_at: string;
  kind: string;
  message: string;
  name: string;
  email: string;
  story_slug: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function cleanStoryTipText(value: unknown, max = 400) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function storyTipKind(value: unknown): StoryTipKind | '' {
  const kind = cleanStoryTipText(value, 20).toLowerCase();
  if (kind === 'tip' || kind === 'news tip' || kind === 'news') return 'tip';
  if (kind === 'correction' || kind === 'fix' || kind === 'fix-this') return 'correction';
  return '';
}

export function storyTipSlug(value: unknown) {
  const slug = cleanStoryTipText(value, 180).replace(/^\/news\//, '');
  if (!slug) return '';
  return /^[a-z0-9][a-z0-9-]{0,178}$/i.test(slug) ? slug : '';
}

export function parseStoryTip(input: Record<string, string>): StoryTipParse {
  if (cleanStoryTipText(input.bastro_hp) || cleanStoryTipText(input.company_website)) return { honeypot: true };
  const kind = storyTipKind(input.kind);
  const message = cleanStoryTipText(input.message ?? input.body, STORY_TIP_MESSAGE_MAX);
  const name = cleanStoryTipText(input.name ?? input.contact, 80);
  const email = cleanStoryTipText(input.email, 160).toLowerCase();
  const storySlug = storyTipSlug(input.story ?? input.slug ?? input.story_slug);
  const token = (input['cf-turnstile-response'] || '').trim().slice(0, 2048);
  if (!kind) return { honeypot: false, ok: false, error: 'kind' };
  if (message.length < STORY_TIP_MESSAGE_MIN) return { honeypot: false, ok: false, error: 'details' };
  if (email && !emailPattern.test(email)) return { honeypot: false, ok: false, error: 'email' };
  return { honeypot: false, ok: true, fields: { kind, message, name, email, storySlug, token } };
}

export async function storyTipIpHash(ip: string) {
  const data = new TextEncoder().encode(`bastropia-story-tip:${ip.trim() || 'unknown'}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function storyTipId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function storyTipThanks(kind: StoryTipKind) {
  return kind === 'correction'
    ? 'Thank you. The desk will read this correction and fix the story if it needs a change.'
    : 'Thank you. The desk reads every tip. A strong one can become a story for your neighbors.';
}
