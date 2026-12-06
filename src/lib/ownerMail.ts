import { newsroomEmail } from '../data/site.ts';
import { paymentAlertFrom, paymentAlertInbox, type AlertEmailBinding, type AlertEmailMessage } from './stripeWebhook.ts';
import { magicLinkMessage } from './ownerAuth.ts';

export function ownerLinkMessage(link: string): AlertEmailMessage {
  return {
    to: '',
    from: { email: newsroomEmail, name: 'Bastropia' },
    subject: 'Your Bastropia sign-in link',
    text: magicLinkMessage(link),
  };
}

export function editAlertMessage(input: {
  name: string;
  listingUrl: string;
  email: string;
  slug: string;
  at: string;
  changes: string;
}): AlertEmailMessage {
  return {
    to: paymentAlertInbox,
    from: paymentAlertFrom,
    replyTo: input.email || undefined,
    subject: `Listing edit: ${input.name || input.slug}`.slice(0, 180),
    text: [
      'A listing owner submitted an edit on Bastropia. It is not live yet.',
      '',
      `Business name: ${input.name || '-'}`,
      `Listing URL: ${input.listingUrl || '-'}`,
      `Slug: ${input.slug || '-'}`,
      `Owner email: ${input.email || '-'}`,
      `Time: ${input.at || '-'}`,
      `Changes: ${input.changes || '-'}`,
      '',
      'Review it at https://bastropia.com/desk/edits',
    ].join('\n'),
  };
}

/** A missing binding or a send error returns false and does not throw. */
export async function sendOwnerMail(binding: AlertEmailBinding | undefined, message: AlertEmailMessage) {
  if (!binding || typeof binding.send !== 'function') {
    console.error('owner mail skipped: binding missing');
    return false;
  }
  if (!message.to) {
    console.error('owner mail skipped: missing recipient');
    return false;
  }
  try {
    await binding.send(message);
    return true;
  } catch (error) {
    console.error('owner mail failed', error instanceof Error ? error.message : 'send');
    return false;
  }
}
