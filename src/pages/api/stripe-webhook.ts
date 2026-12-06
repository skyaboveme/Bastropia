import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { checkoutPurchase } from '../../lib/ownerPlans';
import { recordPurchase } from '../../lib/ownerStore';
import {
  alertEmailMessage,
  paymentAlert,
  verifyStripeSignature,
  type AlertEmailBinding,
} from '../../lib/stripeWebhook';

export const prerender = false;

function reply(status: number, body: string) {
  return new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}

export const POST: APIRoute = async ({ request }) => {
  const worker = env as { STRIPE_WEBHOOK_SECRET?: string; PAYMENT_ALERT_EMAIL?: AlertEmailBinding };
  const secret = worker.STRIPE_WEBHOOK_SECRET || '';
  if (!secret) {
    console.error('stripe webhook: STRIPE_WEBHOOK_SECRET is not set');
    return reply(503, 'not configured');
  }
  const length = Number(request.headers.get('content-length') || 0);
  if (length > 512_000) return reply(413, 'too large');
  const payload = await request.text();
  const ok = await verifyStripeSignature(payload, request.headers.get('stripe-signature'), secret);
  if (!ok) return reply(400, 'bad signature');

  let event: unknown;
  try {
    event = JSON.parse(payload);
  } catch {
    return reply(400, 'bad json');
  }
  const purchase = checkoutPurchase(event);
  if (purchase) {
    try {
      const saved = await recordPurchase(purchase);
      if (saved === 'missing') console.error('stripe webhook: listing_purchases table missing');
    } catch (error) {
      console.error('stripe webhook: purchase write failed', error instanceof Error ? error.message : 'save');
      return reply(500, 'purchase write failed');
    }
  }
  const alert = paymentAlert(event);
  if (!alert) return reply(200, purchase ? 'recorded' : 'ignored');

  const binding = worker.PAYMENT_ALERT_EMAIL;
  if (!binding || typeof binding.send !== 'function') {
    console.error('stripe webhook: PAYMENT_ALERT_EMAIL binding missing');
    return reply(500, 'mail binding missing');
  }
  try {
    await binding.send(alertEmailMessage(alert));
  } catch (error) {
    // Non-2xx makes Stripe retry the delivery later.
    console.error('stripe webhook: alert email failed', (error as { code?: string })?.code || 'send');
    return reply(500, 'mail failed');
  }
  return reply(200, 'sent');
};
