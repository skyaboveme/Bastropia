import { validEmail } from './directoryClaim.ts';

/** Inbox locked by the PRESS_EMAIL send_email binding. */
export const pressInbox = 'howdy@bastropia.com';

/** From address on the bastropia.com routing domain so Email Routing can send it. */
export const pressFrom = { email: 'news@bastropia.com', name: 'Bastropia' };

export const releaseMin = 40;
export const releaseMax = 8000;

export type PressRelease = {
  name: string;
  organization: string;
  email: string;
  phone: string;
  headline: string;
  embargo: string;
  body: string;
  link: string;
};

export type PressParse =
  | { honeypot: true }
  | { honeypot: false; ok: false; error: string }
  | { honeypot: false; ok: true; token: string; release: PressRelease };

export type PressMail = {
  to: string;
  replyTo: string;
  subject: string;
  text: string;
};

export type PressEmailMessage = {
  to: string;
  from: { email: string; name: string };
  replyTo: string;
  subject: string;
  text: string;
};

export type PressEmailBinding = {
  send(message: PressEmailMessage): Promise<{ messageId?: string }>;
};

function oneLine(value: unknown, max: number) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function phoneText(value: unknown) {
  const text = oneLine(value, 30);
  if (!text) return '';
  const digits = text.replace(/\D/g, '');
  const ok = digits.length === 10 || (digits.length === 11 && digits.startsWith('1'));
  return ok ? text : null;
}

function linkText(value: unknown) {
  const text = oneLine(value, 300);
  if (!text) return '';
  try {
    const url = new URL(text);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname.includes('.')) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function releaseText(value: unknown) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, '')
    .trim();
}

export function parsePressRelease(input: Record<string, string>): PressParse {
  if ((input.bastro_hp || input.company_website || '').trim()) return { honeypot: true };
  const name = oneLine(input.name, 80);
  if (!name) return { honeypot: false, ok: false, error: 'name' };
  const organization = oneLine(input.organization, 120);
  if (!organization) return { honeypot: false, ok: false, error: 'organization' };
  const email = validEmail(input.email);
  if (!email) return { honeypot: false, ok: false, error: 'email' };
  const phone = phoneText(input.phone);
  if (phone === null) return { honeypot: false, ok: false, error: 'phone' };
  const headline = oneLine(input.headline, 160);
  if (!headline) return { honeypot: false, ok: false, error: 'headline' };
  const embargo = oneLine(input.embargo, 120);
  const body = releaseText(input.body);
  if (body.length < releaseMin || body.length > releaseMax) return { honeypot: false, ok: false, error: 'release' };
  const link = linkText(input.link);
  if (link === null) return { honeypot: false, ok: false, error: 'link' };
  const token = (input['cf-turnstile-response'] || '').trim().slice(0, 2048);
  if (!token) return { honeypot: false, ok: false, error: 'turnstile' };
  return {
    honeypot: false,
    ok: true,
    token,
    release: { name, organization, email, phone, headline, embargo, body, link },
  };
}

function field(label: string, value: string) {
  return `${label}: ${value || 'Not given'}`;
}

export function pressReleaseMail(release: PressRelease): PressMail {
  return {
    to: pressInbox,
    replyTo: release.email,
    subject: `Press release: ${release.headline}`.slice(0, 200),
    text: [
      'A press release was submitted on bastropia.com.',
      'The newsroom reviews it. It is not published automatically.',
      '',
      field('Name', release.name),
      field('Organization', release.organization),
      field('Email', release.email),
      field('Phone', release.phone),
      field('Headline', release.headline),
      field('Release date or embargo', release.embargo),
      field('Link', release.link),
      '',
      'Release:',
      release.body,
    ].join('\n'),
  };
}

export function pressEmailMessage(release: PressRelease): PressEmailMessage {
  const mail = pressReleaseMail(release);
  return {
    to: mail.to,
    from: pressFrom,
    replyTo: mail.replyTo,
    subject: mail.subject,
    text: mail.text,
  };
}

function errorCode(error: unknown) {
  if (!error || typeof error !== 'object' || !('code' in error)) return '';
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code.slice(0, 80) : '';
}

/** Sends the desk email. A throw or a missing binding is a failure, not a receipt. */
export async function deliverPressRelease(binding: PressEmailBinding | null, release: PressRelease) {
  if (!binding || typeof binding.send !== 'function') return { ok: false as const, code: 'missing' };
  const message = pressEmailMessage(release);
  try {
    await binding.send(message);
    return { ok: true as const, message };
  } catch (error) {
    return { ok: false as const, code: errorCode(error) };
  }
}
