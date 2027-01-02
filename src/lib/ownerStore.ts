import { env } from 'cloudflare:workers';
import { siteUrl } from '../data/site.ts';
import { approvalColumns, approvalSql, type EditPayload } from './ownerEdits.ts';
import {
  bumpLimit,
  consumeLoginToken,
  deleteSession,
  hashToken,
  loginEmailLimit,
  loginIpLimit,
  newToken,
  rateLimited,
  sessionEmail,
  storeLoginToken,
  storeSession,
  type SqlDb,
} from './ownerAuth.ts';
import { bumpDaily, dailyCounts, type ListingEventName } from './listingMetrics.ts';
import { checkoutPurchase, nextTier, type CheckoutPurchase } from './ownerPlans.ts';

export type OwnerListing = {
  id: string;
  slug: string;
  name: string;
  city: string;
  email: string;
  ownerEmail: string;
  phone: string;
  address: string;
  hours: string;
  details: string;
  website: string;
  photoUrl: string;
  tier: string;
  source: 'business' | 'claim';
  complimentaryFeatured?: boolean;
};

type BusinessRow = {
  id: string;
  slug: string;
  name: string;
  city: string;
  email: string;
  owner_email: string;
  phone: string;
  address: string;
  hours: string;
  details: string;
  website: string;
  banner_url: string;
  tier: string;
  featured_comp_started_at?: string;
  featured_comp_until?: string;
};

type ClaimRow = {
  id: string;
  listing_id: string;
  name: string;
  town: string;
  owner_email: string;
  category: string;
};

function database() {
  return (env as { DB?: SqlDb }).DB;
}

export function ownerDbReady() {
  return Boolean(database());
}

function missingTable(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /no such table/i.test(message);
}

export async function listingsForEmail(email: string): Promise<OwnerListing[]> {
  const db = database();
  if (!db) return [];
  const want = email.trim().toLowerCase();
  const listings: OwnerListing[] = [];
  try {
    let businesses: { results?: BusinessRow[] };
    try {
      businesses = await db
        .prepare(
          `SELECT id, slug, name, city, email, owner_email, phone, address, hours, details, website, banner_url, tier, featured_comp_started_at, featured_comp_until
           FROM businesses
           WHERE claim_status = 'verified' AND (lower(owner_email) = ? OR lower(email) = ?)`,
        )
        .bind(want, want)
        .all<BusinessRow>();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/no such column/i.test(message)) throw error;
      businesses = await db
        .prepare(
          `SELECT id, slug, name, city, email, owner_email, phone, address, hours, details, website, banner_url, tier
           FROM businesses
           WHERE claim_status = 'verified' AND (lower(owner_email) = ? OR lower(email) = ?)`,
        )
        .bind(want, want)
        .all<BusinessRow>();
    }
    for (const row of businesses.results || []) {
      listings.push({
        id: row.id,
        slug: row.slug,
        name: row.name,
        city: row.city || '',
        email: row.email || '',
        ownerEmail: row.owner_email || '',
        phone: row.phone || '',
        address: row.address || '',
        hours: row.hours || '',
        details: row.details || '',
        website: row.website || '',
        photoUrl: row.banner_url || '',
        tier: row.tier || '',
        complimentaryFeatured: Boolean(row.featured_comp_started_at && row.featured_comp_until && new Date().toISOString() < row.featured_comp_until),
        source: 'business',
      });
    }
  } catch (error) {
    if (!missingTable(error)) throw error;
  }
  try {
    const claims = await db
      .prepare(
        `SELECT id, listing_id, name, town, owner_email, category
         FROM directory_claims
         WHERE claim_status = 'verified' AND lower(owner_email) = ?`,
      )
      .bind(want)
      .all<ClaimRow>();
    for (const row of claims.results || []) {
      const slug = row.listing_id.startsWith('maps:') ? row.listing_id.slice(5) : row.listing_id;
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) continue;
      if (listings.some((item) => item.slug === slug)) continue;
      listings.push({
        id: '',
        slug,
        name: row.name,
        city: row.town || '',
        email: '',
        ownerEmail: row.owner_email || '',
        phone: '',
        address: '',
        hours: '',
        details: '',
        website: '',
        photoUrl: '',
        tier: '',
        source: 'claim',
      });
    }
  } catch (error) {
    if (!missingTable(error)) throw error;
  }
  return listings.sort((a, b) => a.name.localeCompare(b.name));
}

export async function emailHasApprovedListing(email: string) {
  const rows = await listingsForEmail(email);
  return rows.length > 0;
}

export async function readSessionEmail(token: string | undefined, now = new Date()) {
  const db = database();
  if (!db || !token) return null;
  try {
    return await sessionEmail(db, await hashToken(token), now);
  } catch (error) {
    if (missingTable(error)) return null;
    throw error;
  }
}

export async function openOwnerSession(email: string, now = new Date()) {
  const db = database();
  if (!db) return '';
  const token = newToken();
  await storeSession(db, await hashToken(token), email, now);
  return token;
}

export async function closeOwnerSession(token: string | undefined) {
  const db = database();
  if (!db || !token) return;
  try {
    await deleteSession(db, await hashToken(token));
  } catch (error) {
    if (!missingTable(error)) throw error;
  }
}

export async function beginMagicLink(email: string, ip: string, now = new Date()) {
  const db = database();
  if (!db) return '';
  const emailHits = await bumpLimit(db, `e:${await hashToken(email)}`, now);
  const ipHits = await bumpLimit(db, `i:${await hashToken(ip || 'none')}`, now);
  if (rateLimited(emailHits, loginEmailLimit) || rateLimited(ipHits, loginIpLimit)) return '';
  if (!(await emailHasApprovedListing(email))) return '';
  const token = newToken();
  await storeLoginToken(db, await hashToken(token), email, now);
  return token;
}

export function magicLinkFor(token: string) {
  return `${siteUrl}/owner/enter?token=${encodeURIComponent(token)}`;
}

export async function finishMagicLink(token: string, now = new Date()) {
  const db = database();
  if (!db || !token) return '';
  const email = await consumeLoginToken(db, await hashToken(token), now);
  if (!email) return '';
  return openOwnerSession(email, now);
}

export async function countsFor(slug: string, since: string) {
  const db = database();
  if (!db) return [];
  try {
    return await dailyCounts(db, slug, since);
  } catch (error) {
    if (missingTable(error)) return [];
    throw error;
  }
}

export async function recordListingEvent(slug: string, day: string, event: ListingEventName) {
  const db = database();
  if (!db) return;
  await bumpDaily(db, slug, day, event);
}

export async function saveListingEdit(input: { slug: string; businessId: string; email: string; payload: EditPayload; now?: Date }) {
  const db = database();
  if (!db) return '';
  const id = `edt${newToken().slice(0, 12).toLowerCase()}`;
  await db
    .prepare(
      `INSERT INTO listing_edits (id, slug, business_id, email, payload, status, created_at, reviewed_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, '')`,
    )
    .bind(id, input.slug, input.businessId, input.email, JSON.stringify(input.payload), (input.now || new Date()).toISOString())
    .run();
  return id;
}

export type PendingEdit = { id: string; slug: string; business_id: string; email: string; payload: string; created_at: string; name?: string };

export async function pendingEditFor(slug: string) {
  const db = database();
  if (!db) return null;
  try {
    return await db
      .prepare(
        `SELECT id, slug, business_id, email, payload, created_at FROM listing_edits
         WHERE slug = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1`,
      )
      .bind(slug)
      .first<PendingEdit>();
  } catch (error) {
    if (missingTable(error)) return null;
    throw error;
  }
}

export async function listPendingEdits() {
  const db = database();
  if (!db) return [];
  const listed = await db
    .prepare(
      `SELECT id, slug, business_id, email, payload, created_at FROM listing_edits
       WHERE status = 'pending' ORDER BY created_at ASC LIMIT 100`,
    )
    .all<PendingEdit>();
  return listed.results || [];
}

export async function approveEdit(id: string, now = new Date()) {
  const db = database();
  if (!db) return 'missing';
  const row = await db
    .prepare(`SELECT id, slug, business_id, payload, status FROM listing_edits WHERE id = ?`)
    .bind(id)
    .first<{ id: string; slug: string; business_id: string; payload: string; status: string }>();
  if (!row || row.status !== 'pending') return 'missing';
  const payload = JSON.parse(row.payload) as EditPayload;
  const sets = approvalColumns(payload);
  if (!row.business_id || !sets.length) return 'no-listing';
  const sql = approvalSql(payload);
  await db
    .prepare(sql)
    .bind(...sets.map((item) => item.value), now.toISOString(), row.business_id)
    .run();
  await db.prepare(`UPDATE listing_edits SET status = 'approved', reviewed_at = ? WHERE id = ?`).bind(now.toISOString(), id).run();
  return 'approved';
}

export async function rejectEdit(id: string, now = new Date()) {
  const db = database();
  if (!db) return;
  await db
    .prepare(`UPDATE listing_edits SET status = 'rejected', reviewed_at = ? WHERE id = ? AND status = 'pending'`)
    .bind(now.toISOString(), id)
    .run();
}

export async function purchasesFor(slug: string) {
  const db = database();
  if (!db) return [];
  try {
    const listed = await db
      .prepare(`SELECT plan, status, amount, created_at FROM listing_purchases WHERE slug = ? ORDER BY created_at DESC LIMIT 20`)
      .bind(slug)
      .all<{ plan: string; status: string; amount: string; created_at: string }>();
    return listed.results || [];
  } catch (error) {
    if (missingTable(error)) return [];
    throw error;
  }
}

export async function foundingSold() {
  const db = database();
  if (!db) return 0;
  try {
    const row = await db
      .prepare(`SELECT COUNT(*) AS n FROM listing_purchases WHERE plan = 'featured-founding' AND status = 'active'`)
      .first<{ n: number }>();
    return Number(row?.n) || 0;
  } catch (error) {
    if (missingTable(error)) return 0;
    throw error;
  }
}

export async function recordPurchase(purchase: CheckoutPurchase) {
  const db = database();
  if (!db) return 'missing' as const;
  try {
    const id = `pur${newToken().slice(0, 16).toLowerCase()}`;
    await db
      .prepare(
        `INSERT INTO listing_purchases (id, slug, plan, email, amount, stripe_ref, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'active', ?)
         ON CONFLICT(stripe_ref) DO NOTHING`,
      )
      .bind(id, purchase.slug, purchase.plan, purchase.email, purchase.amount, purchase.stripeRef, new Date().toISOString())
      .run();
    if (purchase.tier) {
      const row = await db.prepare('SELECT tier FROM businesses WHERE slug = ?').bind(purchase.slug).first<{ tier: string }>();
      if (row) {
        const tier = nextTier(row.tier || '', purchase.plan);
        if (tier && tier !== (row.tier || '')) {
          await db.prepare('UPDATE businesses SET tier = ? WHERE slug = ?').bind(tier, purchase.slug).run();
        }
      }
    }
    return 'ok' as const;
  } catch (error) {
    if (missingTable(error)) return 'missing' as const;
    throw error;
  }
}

export { checkoutPurchase };
