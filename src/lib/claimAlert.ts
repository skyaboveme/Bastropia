import { siteUrl } from '../data/site.ts';
import { heardFromLabel } from './directoryClaim.ts';
import { paymentAlertFrom, paymentAlertInbox, type AlertEmailBinding, type AlertEmailMessage } from './stripeWebhook.ts';

export type ClaimAlert = {
  kind: 'claim' | 'listing';
  name: string;
  listingUrl: string;
  claimantName: string;
  email: string;
  phone: string;
  at: string;
  utmSource?: string;
  utmCampaign?: string;
  listingSlug?: string;
  heardFrom?: string;
};

export function publicListingUrl(href: string, slug = '') {
  if (href.startsWith('/') && !href.startsWith('//')) {
    const path = href.split('?')[0] || '/';
    return `${siteUrl}${path}`;
  }
  const clean = slug.trim().replace(/^\/+/, '');
  if (clean && !clean.includes('/') && !clean.includes(':') && !clean.includes('?')) return `${siteUrl}/${clean}`;
  return href || siteUrl;
}

export function claimAlertMessage(alert: ClaimAlert): AlertEmailMessage {
  const heard = heardFromLabel(alert.heardFrom || '') || alert.heardFrom || '';
  const lines = [
    alert.kind === 'claim' ? 'New directory claim on Bastropia.' : 'New directory listing submission on Bastropia.',
    '',
    `Business name: ${alert.name || '-'}`,
    `Listing URL: ${alert.listingUrl || '-'}`,
    `Claimant name: ${alert.claimantName || '-'}`,
    `Email: ${alert.email || '-'}`,
    `Phone: ${alert.phone || '-'}`,
    `Time: ${alert.at || '-'}`,
    `utm_source: ${alert.utmSource || '-'}`,
    `utm_campaign: ${alert.utmCampaign || '-'}`,
    `Listing slug: ${alert.listingSlug || '-'}`,
    `Heard from: ${heard || '-'}`,
  ];
  const label = alert.kind === 'claim' ? 'Claim' : 'Listing';
  return {
    to: paymentAlertInbox,
    from: { email: paymentAlertFrom.email, name: 'Bastropia' },
    replyTo: alert.email || undefined,
    subject: `${label}: ${alert.name || 'directory'}`.slice(0, 180),
    text: lines.join('\n'),
  };
}

/** Sends the desk alert. A missing binding or a send error returns false and does not throw. */
export async function sendClaimAlert(binding: AlertEmailBinding | undefined, alert: ClaimAlert) {
  if (!binding || typeof binding.send !== 'function') {
    console.error('claim alert skipped: PAYMENT_ALERT_EMAIL binding missing');
    return false;
  }
  try {
    await binding.send(claimAlertMessage(alert));
    return true;
  } catch (error) {
    console.error('claim alert failed', error instanceof Error ? error.message : 'send');
    return false;
  }
}
