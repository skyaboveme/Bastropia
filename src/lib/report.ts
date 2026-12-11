import { directoryTowns } from '../data/taxonomy.ts';

export const reportTowns = [...directoryTowns, 'Other'] as const;
export const reportStatuses = ['new', 'verifying', 'approved', 'published', 'declined'] as const;
export type ReportStatus = (typeof reportStatuses)[number];

export const photoMaxBytes = 10 * 1024 * 1024;
export const videoMaxBytes = 100 * 1024 * 1024;
export const maxReportFiles = 3;
/** R2 requires every part except the last to be at least 5 MB. 8 MB stays under the Workers request cap. */
export const reportPartBytes = 8 * 1024 * 1024;

export const reportIpLimit = 5;
export const reportEmailLimit = 5;
export const reportUploadLimit = 20;
export const reportIpWindowMs = 60 * 60 * 1000;
export const reportEmailWindowMs = 24 * 60 * 60 * 1000;

const photoTypes: Record<string, string> = {
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  'image/png': 'image/png',
  'image/webp': 'image/webp',
  'image/heic': 'image/heic',
  'image/heif': 'image/heif',
};
const videoTypes: Record<string, string> = {
  'video/mp4': 'video/mp4',
  'video/quicktime': 'video/quicktime',
};
const extensionType: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
};

export type ReportFields = {
  what: string;
  town: string;
  happenedAt: string;
  link: string;
  creditName: string;
  email: string;
  phone: string;
  correspondent: boolean;
  token: string;
};

export type ReportParse =
  | { honeypot: true }
  | { honeypot: false; ok: false; error: string }
  | { honeypot: false; ok: true; report: ReportFields };

export function overLimit(count: number, limit: number) {
  return count >= limit;
}

export function reportedByLine(name: string, town = '') {
  const who = name.trim();
  const place = town.trim();
  if (!who) return '';
  if (place) return `Reported by ${who}, ${place}, community correspondent`;
  return `Reported by ${who}, community correspondent`;
}

export function photoByLine(name: string) {
  const who = name.trim();
  if (!who) return '';
  return `Photo by ${who}, community correspondent`;
}

export async function reportSubject(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value.trim().toLowerCase()));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function oneLine(value: string, max: number) {
  return value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function extensionOf(name: string) {
  const match = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return match?.[1] || '';
}

export function classifyFile(name: string, type: string, size: number): { kind: 'photo' | 'video'; type: string } | { error: 'type' | 'size' } {
  const hinted = photoTypes[type.toLowerCase()] || videoTypes[type.toLowerCase()] || extensionType[extensionOf(name)] || '';
  if (!hinted) return { error: 'type' };
  const kind = hinted.startsWith('video/') ? 'video' : 'photo';
  if (!Number.isFinite(size) || size <= 0) return { error: 'size' };
  if (size > (kind === 'video' ? videoMaxBytes : photoMaxBytes)) return { error: 'size' };
  return { kind, type: hinted };
}

export function parseReport(input: Record<string, string>): ReportParse {
  if ((input.bastro_hp || input.company_website || '').trim()) return { honeypot: true };
  const what = oneLine(input.what || '', 2000);
  if (what.length < 20) return { honeypot: false, ok: false, error: 'what' };
  const town = (input.town || '').trim();
  if (!reportTowns.includes(town as (typeof reportTowns)[number])) return { honeypot: false, ok: false, error: 'town' };
  const happenedAt = (input.happened_at || '').trim();
  if (happenedAt && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(happenedAt)) return { honeypot: false, ok: false, error: 'when' };
  const link = (input.link || '').trim();
  if (link && !/^https?:\/\/\S{1,300}$/i.test(link)) return { honeypot: false, ok: false, error: 'link' };
  const email = (input.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) return { honeypot: false, ok: false, error: 'email' };
  const phone = oneLine(input.phone || '', 30);
  if (phone && !/^[0-9+().\-\s]{7,30}$/.test(phone)) return { honeypot: false, ok: false, error: 'phone' };
  if (input.rights !== 'yes') return { honeypot: false, ok: false, error: 'rights' };
  const token = (input['cf-turnstile-response'] || '').trim().slice(0, 2048);
  if (!token) return { honeypot: false, ok: false, error: 'turnstile' };
  return {
    honeypot: false,
    ok: true,
    report: {
      what,
      town,
      happenedAt,
      link: link.slice(0, 300),
      creditName: oneLine(input.credit_name || '', 80),
      email,
      phone,
      correspondent: input.correspondent === 'yes',
      token,
    },
  };
}

export function reportMessage(report: ReportFields, submissionId: string) {
  return {
    to: 'howdy@bastropia.com',
    from: { email: 'news@bastropia.com', name: 'Bastropia' },
    replyTo: report.email,
    subject: `Report: ${report.town}`.slice(0, 180),
    text: [
      'A community report was submitted on bastropia.com.',
      'It is not published. The desk queue is /desk/reports.',
      '',
      `Id: ${submissionId}`,
      `Town: ${report.town}`,
      `When: ${report.happenedAt || 'Not given'}`,
      `Credit name: ${report.creditName || 'Not given'}`,
      `Email: ${report.email}`,
      `Phone: ${report.phone || 'Not given'}`,
      `Correspondent credit: ${report.correspondent ? 'yes' : 'no'}`,
      `Link: ${report.link || 'Not given'}`,
      '',
      report.what,
    ].join('\n'),
  };
}

export function isReportStatus(value: string): value is ReportStatus {
  return (reportStatuses as readonly string[]).includes(value);
}

/** Drop GPS and other camera metadata. HEIC stays untouched and must not be published. */
export function stripPhotoMetadata(bytes: Uint8Array, type: string): { bytes: Uint8Array; stripped: true } | { error: 'heic' | 'unknown' } {
  if (type === 'image/heic' || type === 'image/heif' || isHeic(bytes)) return { error: 'heic' };
  if (type === 'image/jpeg' || isJpeg(bytes)) return { bytes: stripJpeg(bytes), stripped: true };
  if (type === 'image/png' || isPng(bytes)) return { bytes: stripPng(bytes), stripped: true };
  if (type === 'image/webp' || isWebp(bytes)) return { bytes: stripWebp(bytes), stripped: true };
  return { error: 'unknown' };
}

function isJpeg(bytes: Uint8Array) {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8;
}

function isPng(bytes: Uint8Array) {
  return bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
}

function isWebp(bytes: Uint8Array) {
  return bytes.length > 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP';
}

function isHeic(bytes: Uint8Array) {
  if (bytes.length < 16 || ascii(bytes, 4, 4) !== 'ftyp') return false;
  const brand = ascii(bytes, 8, 4);
  return brand === 'heic' || brand === 'heif' || brand === 'mif1' || brand === 'heix';
}

function ascii(bytes: Uint8Array, start: number, length: number) {
  return String.fromCharCode(...bytes.slice(start, start + length));
}

function stripJpeg(bytes: Uint8Array) {
  const out: number[] = [0xff, 0xd8];
  let i = 2;
  while (i + 1 < bytes.length) {
    if (bytes[i] !== 0xff) {
      push(out, bytes.subarray(i));
      return new Uint8Array(out);
    }
    while (bytes[i] === 0xff) i += 1;
    const marker = bytes[i];
    i += 1;
    if (marker === 0xd9 || marker === 0xda) {
      out.push(0xff, marker);
      push(out, bytes.subarray(i));
      return new Uint8Array(out);
    }
    if (marker >= 0xd0 && marker <= 0xd8) {
      out.push(0xff, marker);
      continue;
    }
    if (i + 1 >= bytes.length) break;
    const length = (bytes[i] << 8) | bytes[i + 1];
    if (length < 2 || i + length > bytes.length) break;
    const drop = marker === 0xe1 || marker === 0xed;
    if (!drop) {
      out.push(0xff, marker);
      push(out, bytes.subarray(i, i + length));
    }
    i += length;
  }
  return new Uint8Array(out);
}

function stripPng(bytes: Uint8Array) {
  const out: number[] = [...bytes.subarray(0, 8)];
  let i = 8;
  const drop = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt']);
  while (i + 12 <= bytes.length) {
    const length = readUint32(bytes, i);
    const type = ascii(bytes, i + 4, 4);
    const end = i + 12 + length;
    if (length < 0 || end > bytes.length) break;
    if (!drop.has(type)) push(out, bytes.subarray(i, end));
    i = end;
    if (type === 'IEND') break;
  }
  return new Uint8Array(out);
}

function stripWebp(bytes: Uint8Array) {
  const chunks: Uint8Array[] = [];
  let i = 12;
  while (i + 8 <= bytes.length) {
    const type = ascii(bytes, i, 4);
    const size = readUint32LE(bytes, i + 4);
    const end = i + 8 + size + (size % 2);
    if (end > bytes.length) break;
    if (type !== 'EXIF' && type !== 'XMP ') chunks.push(bytes.subarray(i, Math.min(end, bytes.length)));
    i = end;
  }
  const payload = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(12 + payload);
  out.set(bytes.subarray(0, 12));
  writeUint32LE(out, 4, 4 + payload);
  let offset = 12;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function readUint32(bytes: Uint8Array, offset: number) {
  return (bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3];
}

function readUint32LE(bytes: Uint8Array, offset: number) {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24);
}

function writeUint32LE(bytes: Uint8Array, offset: number, value: number) {
  bytes[offset] = value & 0xff;
  bytes[offset + 1] = (value >> 8) & 0xff;
  bytes[offset + 2] = (value >> 16) & 0xff;
  bytes[offset + 3] = (value >> 24) & 0xff;
}

function push(out: number[], bytes: Uint8Array) {
  for (const byte of bytes) out.push(byte);
}
