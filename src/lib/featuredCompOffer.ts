import { featuredBusinessPayUrl } from '../data/payments.ts';
import { facebookPage, newsletterDailyTagId, newsletterWeeklyTagId, newsroomEmail, siteUrl } from '../data/site.ts';
import { emailOk } from './newsletterSubscribe.ts';
import type { AlertEmailMessage } from './stripeWebhook.ts';

export const FEATURED_COMP_MONTHS = 3;
export const FEATURED_COMP_REMINDER_DAYS = 14;

export const FEATURED_COMP_APPROVAL =
  "Your listing is claimed and featured. If you'd like to see Bastrop County news as it comes out, you can follow Bastropia on Facebook: https://www.facebook.com/bastropia";

export const featuredCompOfferCopy = {
  heading: 'Get your business featured free for 3 months',
  lede: "Claim your Bastropia directory listing and subscribe to the Bastropia newsletter, and we'll feature your business in the Bastrop County directory free for 3 months.",
  qualify: ['Claim your business listing on Bastropia.', 'Subscribe to the Bastropia newsletter.'],
  terms:
    "The free 3 months includes your featured directory listing. One offer per business. When the 3 months end, you can keep your featured listing for $19.95 a month, or your listing goes back to a free listing. You won't be charged unless you choose to continue.",
} as const;

export type OfferDb = {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      first<T>(): Promise<T | null>;
      all<T>(): Promise<{ results?: T[] }>;
      run(): Promise<unknown>;
    };
    first<T>(): Promise<T | null>;
    all<T>(): Promise<{ results?: T[] }>;
    run(): Promise<unknown>;
  };
};

export type FeaturedCompRow = {
  id: string;
  slug?: string;
  name?: string;
  owner_email?: string;
  claim_status?: string;
  claimed?: number | string | null;
  tier?: string;
  featured_comp_used?: number | string | null;
  featured_comp_started_at?: string | null;
  featured_comp_until?: string | null;
  featured_comp_reminder_at?: string | null;
};

const paidFeaturedPlans = new Set(['featured-business', 'featured', 'featured-founding', 'partner-page']);

function missingStore(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /no such column/i.test(message) || /no such table/i.test(message);
}

function addUtcMonths(iso: string, months: number) {
  const start = new Date(iso);
  const year = start.getUTCFullYear();
  const month = start.getUTCMonth() + months;
  const day = start.getUTCDate();
  const end = new Date(Date.UTC(year, month, 1, start.getUTCHours(), start.getUTCMinutes(), start.getUTCSeconds(), start.getUTCMilliseconds()));
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(day, lastDay));
  return end.toISOString();
}

export function featuredCompUntil(startedAt: string) {
  return addUtcMonths(startedAt, FEATURED_COMP_MONTHS);
}

export function complimentaryFeaturedActive(
  row: { featured_comp_until?: string | null; featured_comp_started_at?: string | null },
  now = new Date().toISOString(),
) {
  const until = String(row.featured_comp_until || '');
  const started = String(row.featured_comp_started_at || '');
  return Boolean(started && until && now < until);
}

export function listingHasPaidFeatured(purchases: { plan: string; status: string }[]) {
  return purchases.some((row) => row.status === 'active' && paidFeaturedPlans.has(row.plan));
}

export function featuredCompContinueUrl(email: string, slug: string) {
  const url = new URL(featuredBusinessPayUrl);
  const clean = email.trim().toLowerCase();
  if (clean) url.searchParams.set('prefilled_email', clean);
  if (slug) url.searchParams.set('client_reference_id', slug);
  return url.toString();
}

export function featuredCompReminderMessage(input: {
  name: string;
  email: string;
  slug: string;
  until: string;
  views: number;
  websiteClicks: number;
  phoneTaps: number;
  directionsTaps: number;
}): AlertEmailMessage {
  const continueUrl = featuredCompContinueUrl(input.email, input.slug);
  const endDay = input.until.slice(0, 10);
  return {
    to: input.email.trim().toLowerCase(),
    from: { email: newsroomEmail, name: 'Bastropia' },
    subject: `Your featured listing for ${input.name} ends ${endDay}`.slice(0, 180),
    text: [
      `Your free featured listing for ${input.name} ends on ${endDay}.`,
      '',
      'Listing stats so far:',
      `Views: ${input.views}`,
      `Website clicks: ${input.websiteClicks}`,
      `Phone taps: ${input.phoneTaps}`,
      `Direction taps: ${input.directionsTaps}`,
      '',
      'You can keep the featured listing for $19.95 a month:',
      continueUrl,
      '',
      "If you do not continue, the listing goes back to a free listing. You won't be charged unless you choose to continue.",
      '',
      `${siteUrl}/${input.slug}`,
    ].join('\n'),
  };
}

function subscriberRows(body: unknown) {
  if (!body || typeof body !== 'object') return [];
  const subscribers = (body as { subscribers?: unknown }).subscribers;
  if (Array.isArray(subscribers)) return subscribers;
  const subscriber = (body as { subscriber?: unknown }).subscriber;
  return subscriber ? [subscriber] : [];
}

function tagIds(body: unknown) {
  if (!body || typeof body !== 'object') return [];
  const tags = (body as { tags?: unknown }).tags;
  if (!Array.isArray(tags)) return [];
  return tags
    .map((item) => Number(item && typeof item === 'object' ? (item as { id?: unknown }).id : item))
    .filter((id) => Number.isInteger(id) && id > 0);
}

/** True only when Kit shows Daily or Weekly. A directory-claimed tag is not a newsletter subscription. */
export async function newsletterEmailSubscribed(email: string, apiKey: string, fetchImpl: typeof fetch = fetch) {
  const key = apiKey.trim();
  const clean = email.trim().toLowerCase();
  if (!key || !emailOk(clean)) return false;
  try {
    const lookup = await fetchImpl(`https://api.kit.com/v4/subscribers?email_address=${encodeURIComponent(clean)}`, {
      method: 'GET',
      headers: { 'X-Kit-Api-Key': key, accept: 'application/json' },
    });
    if (!lookup.ok) return false;
    const found = subscriberRows(await lookup.json().catch(() => null)).find((item) => {
      if (!item || typeof item !== 'object') return false;
      const row = item as { id?: unknown; email_address?: unknown; state?: unknown };
      return String(row.email_address || '').toLowerCase() === clean || Number(row.id) > 0;
    }) as { id?: unknown; state?: unknown } | undefined;
    const id = Number(found?.id);
    const state = String(found?.state || '').toLowerCase();
    if (!Number.isInteger(id) || id <= 0) return false;
    if (state && state !== 'active') return false;
    const tagged = await fetchImpl(`https://api.kit.com/v4/subscribers/${id}/tags`, {
      method: 'GET',
      headers: { 'X-Kit-Api-Key': key, accept: 'application/json' },
    });
    if (!tagged.ok) return false;
    const ids = tagIds(await tagged.json().catch(() => null));
    return ids.includes(newsletterDailyTagId) || ids.includes(newsletterWeeklyTagId);
  } catch {
    return false;
  }
}

async function readBusiness(db: OfferDb, id: string) {
  try {
    return await db
      .prepare(
        'SELECT id, slug, name, owner_email, claim_status, claimed, tier, featured_comp_used, featured_comp_started_at, featured_comp_until, featured_comp_reminder_at FROM businesses WHERE id = ?',
      )
      .bind(id)
      .first<FeaturedCompRow>();
  } catch (error) {
    if (missingStore(error)) return 'columns' as const;
    throw error;
  }
}

async function purchasesForSlug(db: OfferDb, slug: string) {
  if (!slug) return [];
  try {
    const rows = await db.prepare('SELECT plan, status FROM listing_purchases WHERE slug = ?').bind(slug).all<{ plan: string; status: string }>();
    return rows.results || [];
  } catch (error) {
    if (missingStore(error)) return [];
    throw error;
  }
}

export async function grantFeaturedCompIfQualified(
  db: OfferDb,
  businessId: string,
  input: { now: string; kitKey: string; fetchImpl?: typeof fetch },
): Promise<{ granted: boolean; reason: string; approval: string; until: string }> {
  const empty = { granted: false, reason: '', approval: '', until: '' };
  const row = await readBusiness(db, businessId);
  if (row === 'columns') return { ...empty, reason: 'columns' };
  if (!row) return { ...empty, reason: 'missing' };
  const verified = String(row.claim_status || '') === 'verified' && Number(row.claimed) === 1;
  if (!verified) return { ...empty, reason: 'unverified' };
  if (Number(row.featured_comp_used) === 1 && !complimentaryFeaturedActive(row, input.now)) {
    return { ...empty, reason: 'used' };
  }
  if (complimentaryFeaturedActive(row, input.now)) {
    return { granted: true, reason: 'active', approval: FEATURED_COMP_APPROVAL, until: String(row.featured_comp_until || '') };
  }
  const tier = String(row.tier || '').toLowerCase();
  const purchases = await purchasesForSlug(db, String(row.slug || ''));
  if (listingHasPaidFeatured(purchases) || tier === 'featured' || tier === 'spotlight' || tier === 'charter') {
    return { ...empty, reason: 'paid' };
  }
  const email = String(row.owner_email || '');
  const subscribed = await newsletterEmailSubscribed(email, input.kitKey, input.fetchImpl);
  if (!subscribed) return { ...empty, reason: 'newsletter' };
  const until = featuredCompUntil(input.now);
  try {
    await db
      .prepare(
        'UPDATE businesses SET tier = ?, featured_comp_started_at = ?, featured_comp_until = ?, featured_comp_used = 1 WHERE id = ?',
      )
      .bind('featured', input.now, until, row.id)
      .run();
  } catch (error) {
    if (missingStore(error)) return { ...empty, reason: 'columns' };
    throw error;
  }
  return { granted: true, reason: 'granted', approval: FEATURED_COMP_APPROVAL, until };
}

export async function grantFeaturedCompForEmail(
  db: OfferDb,
  email: string,
  input: { now: string; kitKey: string; fetchImpl?: typeof fetch },
) {
  const clean = email.trim().toLowerCase();
  if (!clean) return [];
  try {
    const rows = await db
      .prepare(
        "SELECT id FROM businesses WHERE claim_status = 'verified' AND claimed = 1 AND lower(owner_email) = ?",
      )
      .bind(clean)
      .all<{ id: string }>();
    const granted = [];
    for (const row of rows.results || []) {
      granted.push(await grantFeaturedCompIfQualified(db, row.id, input));
    }
    return granted;
  } catch (error) {
    if (missingStore(error)) return [];
    throw error;
  }
}

export async function expireFeaturedCompListings(db: OfferDb, now: string) {
  let expired = 0;
  let keptPaid = 0;
  try {
    const rows = await db
      .prepare(
        "SELECT id, slug, tier, featured_comp_until FROM businesses WHERE featured_comp_until <> '' AND featured_comp_until <= ?",
      )
      .bind(now)
      .all<FeaturedCompRow>();
    for (const row of rows.results || []) {
      const purchases = await purchasesForSlug(db, String(row.slug || ''));
      const paid = listingHasPaidFeatured(purchases);
      if (paid) {
        await db.prepare("UPDATE businesses SET featured_comp_until = '' WHERE id = ?").bind(row.id).run();
        keptPaid += 1;
      } else if (String(row.tier || '') === 'featured') {
        await db.prepare("UPDATE businesses SET tier = '', featured_comp_until = '' WHERE id = ?").bind(row.id).run();
      } else {
        await db.prepare("UPDATE businesses SET featured_comp_until = '' WHERE id = ?").bind(row.id).run();
      }
      expired += 1;
    }
  } catch (error) {
    if (missingStore(error)) return { expired: 0, keptPaid: 0, charged: 0 };
    throw error;
  }
  return { expired, keptPaid, charged: 0 };
}

export async function dueFeaturedCompReminders(db: OfferDb, now: string) {
  try {
    const rows = await db
      .prepare(
        "SELECT id, slug, name, owner_email, featured_comp_until, featured_comp_reminder_at FROM businesses WHERE featured_comp_until <> '' AND featured_comp_until > ?",
      )
      .bind(now)
      .all<FeaturedCompRow>();
    const horizon = new Date(now);
    horizon.setUTCDate(horizon.getUTCDate() + FEATURED_COMP_REMINDER_DAYS);
    const limit = horizon.toISOString();
    return (rows.results || []).filter((row) => {
      const until = String(row.featured_comp_until || '');
      const sent = String(row.featured_comp_reminder_at || '');
      return Boolean(until && until <= limit && !sent);
    });
  } catch (error) {
    if (missingStore(error)) return [];
    throw error;
  }
}

export async function markClaimNewsletterOptIn(db: OfferDb, businessId: string, optedIn: boolean) {
  if (!businessId) return false;
  try {
    await db.prepare('UPDATE businesses SET claim_newsletter = ? WHERE id = ?').bind(optedIn ? 1 : 0, businessId).run();
    return true;
  } catch (error) {
    if (missingStore(error)) return false;
    throw error;
  }
}

export { facebookPage };
