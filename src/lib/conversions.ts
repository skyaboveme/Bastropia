import { purchasePlan } from '../config/tracking.ts';

export type ConversionHit = {
  /** GA4 event name. */
  event: 'newsletter_signup' | 'claim_submit' | 'claim_verified' | 'event_submit' | 'upgrade_request' | 'ad_request' | 'purchase';
  /** Meta standard event. Passed to fbq with the same event id. */
  meta: 'Lead' | 'CompleteRegistration' | 'SubmitApplication' | 'Purchase';
  /** De-dupe key. Purchase uses localStorage. The others use sessionStorage. */
  id: string;
  ga: Record<string, unknown>;
  fb: Record<string, unknown>;
};

const intakeId = /^BAS-[A-F0-9]{8}$/;
const checkoutSession = /^cs_[A-Za-z0-9_]{8,200}$/;
const planSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const sourceToken = /^[A-Za-z0-9._-]{1,64}$/;

const upgradePlan: Record<string, string> = {
  spotlight: 'event-spotlight',
  featured: 'event-featured',
  'lost-pines': 'event-lost-pines',
};

const adPlan: Record<string, string> = {
  'directory-featured': 'featured-business',
  'directory-spotlight': 'directory-spotlight',
  'directory-partner': 'partner-page',
  'front-banner': 'page-sponsor',
  'news-banner': 'page-sponsor',
  'scores-banner': 'page-sponsor',
  'event-banner': 'page-sponsor',
  'weather-banner': 'page-sponsor',
  'weekend-banner': 'page-sponsor',
  'home-banner': 'site-banner',
  anchor: 'anchor',
};

function cleanSource(value: string) {
  const source = value.trim();
  return sourceToken.test(source) ? source : '';
}

/** Real newsletter success only. A bare /thanks or an error does not count. */
export function newsletterConversion(input: { error: string; id: string; kind: string; list: string }): ConversionHit | null {
  if (input.error || input.id || input.kind !== 'newsletter') return null;
  const list = input.list === 'daily' || input.list === 'weekly' ? input.list : '';
  const ga: Record<string, unknown> = { method: 'site_form' };
  if (list) ga.list = list;
  return {
    event: 'newsletter_signup',
    meta: 'Lead',
    id: 'newsletter_signup',
    ga,
    fb: { content_name: 'newsletter' },
  };
}

/** Claim thanks page. The receipt has to exist. The listing id stays off the event. */
export function claimSubmitConversion(input: { id: string; found: boolean; source: string }): ConversionHit | null {
  if (!input.found || !input.id) return null;
  const source = cleanSource(input.source);
  const ga: Record<string, unknown> = {};
  if (source) ga.source = source;
  return {
    event: 'claim_submit',
    meta: 'CompleteRegistration',
    id: input.id.slice(0, 80),
    ga,
    fb: { content_name: 'directory_claim' },
  };
}

export function claimVerifiedConversion(): ConversionHit {
  return {
    event: 'claim_verified',
    meta: 'SubmitApplication',
    id: 'claim_verified',
    ga: {},
    fb: { content_name: 'claim_verified' },
  };
}

export function deskConversion(input: {
  id: string;
  kind: string;
  record: { type: string; fields: Record<string, string> } | null;
}): ConversionHit | null {
  const kind = input.kind;
  if (kind !== 'event' && kind !== 'upgrade' && kind !== 'ad') return null;
  if (!intakeId.test(input.id)) return null;
  if (input.record && input.record.type !== kind) return null;
  if (kind === 'event') {
    return {
      event: 'event_submit',
      meta: 'SubmitApplication',
      id: input.id,
      ga: { item: 'event' },
      fb: { content_name: 'event' },
    };
  }
  const raw = input.record?.fields.tier || input.record?.fields.placement || '';
  const plan = kind === 'upgrade' ? upgradePlan[raw] || '' : adPlan[raw] || '';
  const ga: Record<string, unknown> = {};
  const fb: Record<string, unknown> = { content_name: kind };
  if (plan) {
    ga.plan = plan;
    fb.content_category = plan;
  }
  return {
    event: kind === 'upgrade' ? 'upgrade_request' : 'ad_request',
    meta: 'SubmitApplication',
    id: input.id,
    ga,
    fb,
  };
}

/** Stripe return. Value is sent only when the plan slug is one we sell. */
export function purchaseConversion(input: { plan: string; sessionId: string }): ConversionHit | null {
  if (!checkoutSession.test(input.sessionId)) return null;
  const slug = planSlug.test(input.plan) ? input.plan : '';
  const plan = slug ? purchasePlan(slug) : undefined;
  const ga: Record<string, unknown> = { transaction_id: input.sessionId, currency: 'USD' };
  const fb: Record<string, unknown> = { currency: 'USD' };
  if (plan) {
    ga.value = plan.value;
    ga.items = [{ item_id: plan.slug, item_name: plan.name }];
    fb.value = plan.value;
    fb.content_ids = [plan.slug];
    fb.content_name = plan.name;
    fb.content_type = 'product';
  }
  return { event: 'purchase', meta: 'Purchase', id: input.sessionId, ga, fb };
}
