import { timingSafeEqual } from 'node:crypto';
import { isLocalHost } from './auth.ts';
import { readSecret } from './claimKit.ts';

export const MEMORIES_OPENS_AT = new Date('2027-01-04T06:00:00.000Z'); // 12:00 AM CT
export const MEMORIES_CLOSES_AT = new Date('2027-01-18T05:59:59.999Z'); // 11:59 PM CT on Jan 17
export const MEMORIES_PHOTO_MAX_BYTES = 15 * 1024 * 1024;
export const MEMORIES_FORM_MAX_BYTES = 16 * 1024 * 1024;
export const MEMORIES_RATE_LIMIT = 8;
export const MEMORIES_RATE_WINDOW_MS = 60 * 60 * 1000;
export const MEMORIES_PHOTO_PREFIX = 'contest/memories/';

export type MemoriesPhase = 'soon' | 'open' | 'closed';

export type MemoriesPhotoKind = {
  mime: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/heic';
  ext: 'jpg' | 'png' | 'webp' | 'heic';
};

export type MemoriesFields = {
  name: string;
  email: string;
  city: string;
  year: string;
  place: string;
  story: string;
  permission: boolean;
  rules: boolean;
  newsletter: boolean;
  honeypot: boolean;
  token: string;
};

export type MemoriesParse =
  | { honeypot: true }
  | { honeypot: false; ok: false; error: string }
  | { honeypot: false; ok: true; fields: MemoriesFields };

export type MemoriesEntry = {
  id: string;
  created_at: string;
  name: string;
  email: string;
  city: string;
  year_approx: string;
  place: string;
  story: string;
  photo_key: string;
  photo_type: string;
  photo_name: string;
  photo_bytes: number;
  permission: number;
  rules: number;
  newsletter: number;
  gallery_approved?: number;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function memoriesPhase(now: Date = new Date()): MemoriesPhase {
  if (now.getTime() < MEMORIES_OPENS_AT.getTime()) return 'soon';
  if (now.getTime() > MEMORIES_CLOSES_AT.getTime()) return 'closed';
  return 'open';
}

export function memoriesPreviewPhase(preview: string, deskOk: boolean): MemoriesPhase | '' {
  if (!deskOk) return '';
  if (preview === 'soon' || preview === 'open' || preview === 'closed') return preview;
  return '';
}

export function memoriesVisiblePhase(now: Date, preview: string, deskOk: boolean): MemoriesPhase {
  return memoriesPreviewPhase(preview, deskOk) || memoriesPhase(now);
}

export function memoriesAccepting(now: Date, preview: string, deskOk: boolean) {
  if (memoriesPhase(now) === 'open') return true;
  return memoriesPreviewPhase(preview, deskOk) === 'open';
}

export function cleanMemoriesText(value: unknown, max = 400) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function parseMemoriesFields(input: Record<string, string>): MemoriesParse {
  if (cleanMemoriesText(input.bastro_hp) || cleanMemoriesText(input.company_website)) return { honeypot: true };
  const name = cleanMemoriesText(input.name, 80);
  const email = cleanMemoriesText(input.email, 160).toLowerCase();
  const city = cleanMemoriesText(input.city, 80);
  const year = cleanMemoriesText(input.year, 40);
  const place = cleanMemoriesText(input.place, 160);
  const story = cleanMemoriesText(input.story, 1200);
  const permission = input.permission === 'yes';
  const rules = input.rules === 'yes';
  const newsletter = input.newsletter === 'yes';
  const token = (input['cf-turnstile-response'] || '').trim().slice(0, 2048);
  if (!name) return { honeypot: false, ok: false, error: 'name' };
  if (!emailPattern.test(email)) return { honeypot: false, ok: false, error: 'email' };
  if (!city) return { honeypot: false, ok: false, error: 'city' };
  if (!year) return { honeypot: false, ok: false, error: 'year' };
  if (!place) return { honeypot: false, ok: false, error: 'place' };
  if (story.length < 8) return { honeypot: false, ok: false, error: 'story' };
  if (!permission) return { honeypot: false, ok: false, error: 'permission' };
  if (!rules) return { honeypot: false, ok: false, error: 'rules' };
  return {
    honeypot: false,
    ok: true,
    fields: { name, email, city, year, place, story, permission, rules, newsletter, honeypot: false, token },
  };
}

function startsWith(bytes: Uint8Array, signature: number[]) {
  return signature.every((value, index) => bytes[index] === value);
}

function ascii(bytes: Uint8Array, start: number, length: number) {
  return String.fromCharCode(...bytes.slice(start, start + length));
}

export function sniffMemoriesPhoto(bytes: Uint8Array): MemoriesPhotoKind | null {
  if (bytes.length < 12) return null;
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: 'jpg' };
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: 'image/png', ext: 'png' };
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  if (ascii(bytes, 4, 4) === 'ftyp') {
    const brand = ascii(bytes, 8, 4).toLowerCase();
    if (['heic', 'heif', 'mif1', 'msf1', 'heix', 'hevc'].includes(brand)) return { mime: 'image/heic', ext: 'heic' };
  }
  return null;
}

export function memoriesPhotoKey(id: string, ext: string) {
  return `${MEMORIES_PHOTO_PREFIX}${id}.${ext}`;
}

export function memoriesPhotoKeyOk(key: string) {
  return /^contest\/memories\/[a-z0-9]+\.(jpg|png|webp|heic)$/.test(key);
}

export async function memoriesIpHash(ip: string) {
  const data = new TextEncoder().encode(`bastropia-memories:${ip.trim() || 'unknown'}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function memoriesDeskKey(binding?: unknown) {
  return readSecret(binding, process.env.BASTROPIA_DESK_KEY);
}

export function memoriesDeskAllowed(hostname: string, cookie: string | undefined, binding?: unknown) {
  const key = memoriesDeskKey(binding);
  if (!key) return isLocalHost(hostname);
  if (!cookie || cookie.length !== key.length) return false;
  return timingSafeEqual(Buffer.from(cookie), Buffer.from(key));
}

export function memoriesDeskConfigured(binding?: unknown) {
  return Boolean(memoriesDeskKey(binding));
}

function csvCell(value: string | number) {
  const text = String(value ?? '');
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function memoriesCsv(rows: MemoriesEntry[]) {
  const header = [
    'id',
    'created_at',
    'name',
    'email',
    'city',
    'year',
    'place',
    'story',
    'photo_type',
    'photo_name',
    'photo_bytes',
    'newsletter',
    'photo_path',
  ];
  const lines = [header.join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.id,
        row.created_at,
        row.name,
        row.email,
        row.city,
        row.year_approx,
        row.place,
        row.story,
        row.photo_type,
        row.photo_name,
        row.photo_bytes,
        row.newsletter ? 'yes' : 'no',
        `/api/memories/photo/${row.id}`,
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return `${lines.join('\n')}\n`;
}

export function memoriesEntryId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
