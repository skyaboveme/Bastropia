import { formspreeEndpoint, siteUrl } from '../data/site.ts';
import { paymentAlertFrom, paymentAlertInbox } from './stripeWebhook.ts';

/** Desk forms that are not Kit newsletter/alert signups. */
export const formspreeIntakeTypes = new Set(['ad', 'upgrade', 'event', 'business', 'tip']);

type FormspreePayload = {
  email: string;
  subject: string;
  fields: Record<string, string>;
};

/**
 * Email the desk through Formspree. Used from Worker API routes after local
 * validation — Astro forms keep posting to /api/intake and /api/tip.
 */
export async function notifyFormspree({ email, subject, fields }: FormspreePayload, endpoint = formspreeEndpoint) {
  if (!endpoint) return false;
  const body: Record<string, string> = {
    email,
    _replyto: email,
    _subject: subject.slice(0, 200),
  };
  for (const [key, value] of Object.entries(fields)) {
    if (!value) continue;
    if (key === 'email' || key === 'from' || key === 'bastro_hp' || key === 'company_website') continue;
    body[key] = value.slice(0, 4000);
  }
  if (!body.message && body.summary) body.message = body.summary;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Origin: siteUrl,
        Referer: `${siteUrl}/`,
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.error('formspree', response.status, detail.slice(0, 300));
      return false;
    }
    return true;
  } catch (error) {
    console.error('formspree', error);
    return false;
  }
}

export function formspreeSubject(type: string, summary: string) {
  const labels: Record<string, string> = {
    ad: 'Ad request',
    upgrade: 'Upgrade request',
    event: 'Event submission',
    business: 'Business listing',
    tip: 'Tip',
    special: 'Restaurant special',
  };
  const label = labels[type] || 'Desk note';
  return `Bastropia ${label}: ${summary}`.slice(0, 180);
}

export type SpecialNotice = {
  id: string;
  summary: string;
  fields: Record<string, string>;
};

type MailMessage = {
  to: string;
  from: { email: string; name: string };
  replyTo?: string;
  subject: string;
  text: string;
};

type MailBinding = { send: (message: MailMessage) => Promise<unknown> } | undefined;

/** Desk note for a restaurant special. The saved record stays even when this cannot send. */
export function specialDeskMessage(record: SpecialNotice): MailMessage {
  const fields = record.fields;
  return {
    to: paymentAlertInbox,
    from: paymentAlertFrom,
    replyTo: fields.email || undefined,
    subject: formspreeSubject('special', record.summary),
    text: [
      'New restaurant special on Bastropia. It is not live until the desk reviews it.',
      '',
      `Id: ${record.id}`,
      `Summary: ${record.summary}`,
      `Restaurant: ${fields.restaurant || '-'}`,
      `Town: ${fields.town || '-'}`,
      `Offer: ${fields.title || '-'}`,
      `When: ${fields.when || '-'}`,
      `Details: ${fields.details || '-'}`,
      `Contact: ${fields.contact || '-'}`,
      `Phone: ${fields.phone || '-'}`,
      `Email: ${fields.email || '-'}`,
    ].join('\n'),
  };
}

/**
 * Tell the desk about a saved special. A missing Formspree endpoint or mail binding
 * returns false and does not throw, so the KV save can still succeed.
 */
export async function notifySpecialIntake(
  record: SpecialNotice,
  options?: {
    notify?: typeof notifyFormspree;
    endpoint?: string | null;
    sendMail?: (binding: MailBinding, message: MailMessage) => Promise<boolean>;
    binding?: MailBinding;
  },
) {
  const notify = options?.notify ?? notifyFormspree;
  const endpoint = options && 'endpoint' in options ? options.endpoint : formspreeEndpoint;
  let sent = false;
  try {
    if (endpoint) {
      sent = await notify(
        {
          email: record.fields.email || paymentAlertFrom.email,
          subject: formspreeSubject('special', record.summary),
          fields: { type: 'special', id: record.id, summary: record.summary, ...record.fields },
        },
        endpoint,
      );
    }
  } catch {
    sent = false;
  }
  try {
    if (options?.sendMail) {
      const mailed = await options.sendMail(options.binding, specialDeskMessage(record));
      sent = mailed || sent;
    }
  } catch {
    /* The special is already stored. */
  }
  return sent;
}
