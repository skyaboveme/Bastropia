import { submitCategoryOptions } from '../data/directoryCategories.ts';
import { directoryMapFor } from './directoryMaps.ts';
import { eatsMapFor } from './eatsMaps.ts';

/**
 * Pending claim only. claimed stays 0 until a person verifies it.
 * A later step may copy verified claims into Kit. Partners and Featured listings stay out of that sync.
 */
export const claimUpdateSql =
  'UPDATE businesses SET claimed = ?, claimed_at = ?, owner_name = ?, owner_email = ?, owner_phone = ?, claim_status = ?, claim_notes = ?, claim_utm_source = ?, claim_utm_campaign = ?, claim_listing_slug = ?, claim_heard_from = ? WHERE id = ?';

/** Same claim columns as a normal claim, plus the not-for-Kit flag. Public listing columns stay out. */
export const featuredClaimUpdateSql =
  'UPDATE businesses SET claimed = ?, claimed_at = ?, owner_name = ?, owner_email = ?, owner_phone = ?, claim_status = ?, claim_notes = ?, claim_kit = ?, claim_utm_source = ?, claim_utm_campaign = ?, claim_listing_slug = ?, claim_heard_from = ? WHERE id = ?';

/** A claim that is not written onto a businesses row. A listed claim stores kit_ok 1. Partner, Featured, and claim_kit no store 0. */
export const offDirectoryClaimSql =
  'INSERT INTO directory_claims (id, listing_id, business_id, name, town, category, owner_name, owner_email, owner_phone, claim_status, claim_notes, kit_ok, source, claim_utm_source, claim_utm_campaign, claim_listing_slug, claim_heard_from, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';

export type ClaimListingSource = {
  id: string;
  name: string;
  category: string;
  town: string | null;
  phone?: string;
  website?: string | null;
  hours?: string;
  href: string;
  source: string;
  tier?: string;
  partnerSlug?: string;
};

export type ClaimListing = {
  id: string;
  slug: string;
  name: string;
  town: string;
  category: string;
  phone: string;
  website: string;
  hours: string;
  href: string;
  /** businesses.id when this card is already a D1 row. Empty for partners and chamber-only names. */
  businessId: string;
  source: string;
  tier: string;
};

/** Stored on the claim. Empty strings are allowed. Unknown or unsafe query values become empty. */
export type ClaimAttribution = {
  utmSource: string;
  utmCampaign: string;
  listingSlug: string;
  heardFrom: string;
};

export const emptyClaimAttribution: ClaimAttribution = {
  utmSource: '',
  utmCampaign: '',
  listingSlug: '',
  heardFrom: '',
};

/** Select values on the claim form. Blank is "Prefer not to say". */
export const heardFromOptions = [
  { value: '', label: 'Prefer not to say' },
  { value: 'kit-email', label: 'Kit email' },
  { value: 'google', label: 'Google' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'friend', label: 'Friend' },
  { value: 'other', label: 'Other' },
] as const;

const heardFromValues = new Set<string>(heardFromOptions.map((item) => item.value));

export type ClaimPayload = {
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  notes: string;
  /** 'no' is an explicit Kit opt-out. Anything else is eligible for Kit. */
  claimKit?: string;
  attribution?: ClaimAttribution;
};

/** Listed claims are eligible for Kit. Partner, Featured, and an explicit claim_kit of no are not. */
export function claimStoredKitOk(claim: { claimKit?: string | null }, source: 'partner' | 'featured' | 'listed') {
  if ((claim.claimKit || '').trim().toLowerCase() === 'no') return 0;
  if (source !== 'listed') return 0;
  return 1;
}

export type ClaimStatement = {
  bind(...values: unknown[]): ClaimStatement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results?: T[] }>;
  run(): Promise<unknown>;
};

export type ClaimDb = {
  prepare(sql: string): ClaimStatement;
};

function trackingToken(value: unknown, max: number) {
  const text = String(value ?? '')
    .trim()
    .toLowerCase()
    .slice(0, max);
  if (!text || !/^[a-z0-9][a-z0-9_-]*$/.test(text)) return '';
  return text;
}

function listingSlugToken(value: unknown) {
  const text = String(value ?? '')
    .trim()
    .toLowerCase()
    .slice(0, 80);
  if (!text || !/^[a-z0-9][a-z0-9-]*$/.test(text)) return '';
  return text;
}

/** Keeps short campaign tokens. Drops anything with spaces, markup, or an unexpected character. */
export function sanitizeClaimAttribution(input: {
  utm_source?: unknown;
  utm_campaign?: unknown;
  b?: unknown;
  heard_from?: unknown;
  utmSource?: unknown;
  utmCampaign?: unknown;
  listingSlug?: unknown;
  heardFrom?: unknown;
}): ClaimAttribution {
  const heard = String(input.heard_from ?? input.heardFrom ?? '')
    .trim()
    .toLowerCase();
  return {
    utmSource: trackingToken(input.utm_source ?? input.utmSource, 64),
    utmCampaign: trackingToken(input.utm_campaign ?? input.utmCampaign, 64),
    listingSlug: listingSlugToken(input.b ?? input.listingSlug),
    heardFrom: heardFromValues.has(heard) ? heard : '',
  };
}

/** Preselect Kit email when the visit came from a Kit link and the person has not chosen yet. */
export function claimHeardFromChoice(attribution: ClaimAttribution, heardFromWasSent: boolean) {
  if (heardFromWasSent) return attribution.heardFrom;
  if (attribution.utmSource === 'kit') return 'kit-email';
  return '';
}

export function heardFromLabel(value: string) {
  return heardFromOptions.find((item) => item.value === value)?.label || '';
}

export function claimOutreachValues(claim: ClaimPayload) {
  const attr = claim.attribution ?? emptyClaimAttribution;
  return [attr.utmSource, attr.utmCampaign, attr.listingSlug, attr.heardFrom] as const;
}

/** Query string without a leading ? . Empty when every outreach field is blank. */
export function claimAttributionSearch(attribution?: Partial<ClaimAttribution> | null) {
  const clean = sanitizeClaimAttribution(attribution ?? {});
  const params = new URLSearchParams();
  if (clean.utmSource) params.set('utm_source', clean.utmSource);
  if (clean.utmCampaign) params.set('utm_campaign', clean.utmCampaign);
  if (clean.listingSlug) params.set('b', clean.listingSlug);
  if (clean.heardFrom) params.set('heard_from', clean.heardFrom);
  return params.toString();
}

/** Error redirects with no listing id go to /claim. A known id stays on the claim form. */
export function claimErrorLocation(input: {
  listingId?: string;
  error: string;
  utmSource?: string;
  utmCampaign?: string;
  listingSlug?: string;
  heardFrom?: string;
}) {
  const id = (input.listingId || '').trim().slice(0, 300);
  const query = new URLSearchParams();
  if (id) query.set('id', id);
  query.set('error', input.error);
  if (input.utmSource) query.set('utm_source', input.utmSource);
  if (input.utmCampaign) query.set('utm_campaign', input.utmCampaign);
  if (input.listingSlug) query.set('b', input.listingSlug);
  if (input.heardFrom) query.set('heard_from', input.heardFrom);
  return `${id ? '/directory/claim' : '/claim'}?${query}`;
}

export function directoryClaimHref(id: string, attribution?: Partial<ClaimAttribution> | null) {
  const base = `/directory/claim?id=${encodeURIComponent(id.trim())}`;
  const extra = claimAttributionSearch(attribution);
  return extra ? `${base}&${extra}` : base;
}

export function claimDeskNotice(listing: ClaimListing, claim: ClaimPayload) {
  const attr = claim.attribution ?? emptyClaimAttribution;
  return {
    email: claim.ownerEmail,
    subject: `Bastropia directory claim: ${listing.name}`.slice(0, 180),
    fields: {
      summary: `${listing.name} (${listing.town}) claimed by ${claim.ownerName}`,
      listing: listing.name,
      town: listing.town,
      category: listing.category,
      owner_name: claim.ownerName,
      owner_phone: claim.ownerPhone,
      utm_source: attr.utmSource,
      utm_campaign: attr.utmCampaign,
      listing_slug: attr.listingSlug,
      heard_from: heardFromLabel(attr.heardFrom),
    },
  };
}

function oneLine(value: unknown, max: number) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function validEmail(value: unknown) {
  const email = oneLine(value, 160).toLowerCase();
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) return '';
  return email;
}

function phoneText(value: unknown) {
  const text = oneLine(value, 30);
  if (!text) return '';
  const digits = text.replace(/\D/g, '');
  const ok = digits.length === 10 || (digits.length === 11 && digits.startsWith('1'));
  return ok ? text : null;
}

function websiteText(value: unknown) {
  const text = oneLine(value, 300);
  if (!text) return '';
  if (/^(javascript|data|vbscript):/i.test(text)) return null;
  return text;
}

export function categoryFixOptions(current: string) {
  const options = submitCategoryOptions([]);
  const trimmed = current.trim();
  if (trimmed && !options.some((item) => item.toLowerCase() === trimmed.toLowerCase())) options.unshift(trimmed);
  return options;
}

export function normalizeCategoryFix(value: unknown, current: string) {
  const text = oneLine(value, 80);
  if (!text) return { ok: true as const, value: '' };
  const match = categoryFixOptions(current).find((item) => item.toLowerCase() === text.toLowerCase());
  if (!match) return { ok: false as const };
  if (match.toLowerCase() === current.trim().toLowerCase()) return { ok: true as const, value: '' };
  return { ok: true as const, value: match };
}

export function claimNotes(
  listing: { phone: string; website: string; hours: string; category: string },
  fixes: { phone: string; website: string; hours: string; category: string },
) {
  const lines: string[] = [];
  const add = (label: string, next: string, current: string) => {
    if (!next) return;
    if (next.toLowerCase() === current.trim().toLowerCase()) return;
    lines.push(`${label}: ${next}`);
  };
  add('phone', fixes.phone, listing.phone);
  add('website', fixes.website, listing.website);
  add('hours', fixes.hours, listing.hours);
  add('category', fixes.category, listing.category);
  return lines.join('\n').slice(0, 2000);
}

export function claimWriteValues(claim: ClaimPayload, at: string, id: string) {
  return [0, at, claim.ownerName, claim.ownerEmail, claim.ownerPhone, 'pending', claim.notes, ...claimOutreachValues(claim), id] as const;
}

export function featuredClaimValues(claim: ClaimPayload, at: string, id: string) {
  return [0, at, claim.ownerName, claim.ownerEmail, claim.ownerPhone, 'pending', claim.notes, 'no', ...claimOutreachValues(claim), id] as const;
}

export function claimUpdateColumns(sql = claimUpdateSql) {
  const start = sql.toUpperCase().indexOf(' SET ');
  const end = sql.toUpperCase().indexOf(' WHERE ');
  const set = sql.slice(start + 5, end);
  return [...set.matchAll(/([a-z_]+)\s*=/gi)].map((match) => match[1]);
}

function pathSlug(href: string) {
  if (!href.startsWith('/')) return '';
  const path = href.slice(1).split(/[?#]/)[0] ?? '';
  if (!path || path.includes('/')) return '';
  return path;
}

export function claimListingFromEntry(entry: ClaimListingSource): ClaimListing {
  const slug = entry.partnerSlug || pathSlug(entry.href);
  return {
    id: entry.id,
    slug,
    name: entry.name.trim(),
    town: entry.town?.trim() || 'Bastrop County',
    category: entry.category.trim(),
    phone: (entry.phone || '').trim(),
    website: (entry.website || '').trim(),
    hours: (entry.hours || '').trim(),
    href: entry.href,
    businessId: entry.source === 'listed' ? entry.id : '',
    source: entry.source,
    tier: (entry.tier || '').toLowerCase(),
  };
}

/** Charter uses the Featured treatment. Spotlight stays a normal listing. A verified owner does not see Claim. */
export function showClaimButton(input: { badges?: string[]; id?: string; tier?: string; source?: string; ownerVerified?: boolean }) {
  if (input.ownerVerified) return false;
  const badges = input.badges ?? [];
  if (badges.includes('Featured') || badges.includes('Charter Member') || badges.includes('Partner')) return false;
  if ((input.source || '') === 'partner' || (input.id || '').startsWith('partner:')) return false;
  const tier = (input.tier || '').toLowerCase();
  if (tier === 'featured' || tier === 'charter') return false;
  return true;
}

/** Same claim rule, read from a /directory/index.json row. */
export function indexRowClaimable(row: { id?: string; b?: string; k?: number; ov?: number }) {
  if (row.ov) return false;
  const badges: string[] = [];
  if (row.b === 'Featured' || row.b === 'Charter Member' || row.b === 'Spotlight') badges.push(row.b);
  if (row.k || row.b === 'Partner' || row.b === 'Partner page') badges.push('Partner');
  const tier = row.b === 'Featured' ? 'featured' : row.b === 'Charter Member' ? 'charter' : row.b === 'Spotlight' ? 'spotlight' : '';
  const partner = Boolean(row.k) || (row.id || '').startsWith('partner:');
  return showClaimButton({ id: row.id, badges, tier, source: partner ? 'partner' : 'listed' });
}

/** Partners and Featured listings must not enter Kit. */
export function claimRoute(listing: { source: string; id: string; tier: string }): 'partner' | 'featured' | 'listed' {
  if (listing.source === 'partner' || listing.id.startsWith('partner:')) return 'partner';
  const tier = listing.tier.toLowerCase();
  if (tier === 'featured' || tier === 'charter') return 'featured';
  return 'listed';
}

export function matchClaimListing(entries: ClaimListingSource[], key: string) {
  const raw = key.trim();
  if (!raw || raw.length > 300) return null;
  const needle = raw.toLowerCase();
  const byHref = `/${raw}`.toLowerCase();
  for (const entry of entries) {
    if (!entry.id || !entry.name) continue;
    if (entry.id === raw || entry.id.toLowerCase() === needle) return claimListingFromEntry(entry);
    if (entry.partnerSlug && entry.partnerSlug.toLowerCase() === needle) return claimListingFromEntry(entry);
    const href = entry.href.toLowerCase();
    if (href === byHref || href === needle) return claimListingFromEntry(entry);
    const slug = pathSlug(entry.href).toLowerCase();
    if (slug && slug === needle) return claimListingFromEntry(entry);
  }
  for (const entry of entries) {
    if (!entry.id || !entry.name) continue;
    const mapped = directoryMapFor({ name: entry.name, town: entry.town, href: entry.href });
    if (mapped?.slug.toLowerCase() === needle) return claimListingFromEntry(entry);
    const eat = eatsMapFor(entry.name, entry.town, entry.href);
    if (eat?.slug.toLowerCase() === needle) return claimListingFromEntry(entry);
  }
  return null;
}

export type ClaimParse =
  | { honeypot: true }
  | { honeypot: false; ok: false; error: string }
  | {
      honeypot: false;
      ok: true;
      listingId: string;
      token: string;
      fixes: { phone: string; website: string; hours: string; category: string };
      owner: { name: string; email: string; phone: string };
      claimKit: '' | 'no';
      newsletter: boolean;
      attribution: ClaimAttribution;
    };

export function parseClaimSubmission(input: Record<string, string>): ClaimParse {
  if ((input.bastro_hp || input.company_website || '').trim()) return { honeypot: true };
  const listingId = (input.listing_id || '').trim().slice(0, 300);
  if (!listingId) return { honeypot: false, ok: false, error: 'claim' };
  const ownerName = oneLine(input.owner_name, 80);
  if (!ownerName) return { honeypot: false, ok: false, error: 'name' };
  const ownerEmail = validEmail(input.owner_email);
  if (!ownerEmail) return { honeypot: false, ok: false, error: 'email' };
  const ownerPhone = phoneText(input.owner_phone);
  if (ownerPhone === null) return { honeypot: false, ok: false, error: 'phone' };
  if (input.represent !== 'yes') return { honeypot: false, ok: false, error: 'represent' };
  const fixPhone = phoneText(input.fix_phone);
  if (fixPhone === null) return { honeypot: false, ok: false, error: 'phone' };
  const fixWebsite = websiteText(input.fix_website);
  if (fixWebsite === null) return { honeypot: false, ok: false, error: 'details' };
  const fixHours = oneLine(input.fix_hours, 400);
  const token = (input['cf-turnstile-response'] || '').trim().slice(0, 2048);
  if (!token) return { honeypot: false, ok: false, error: 'turnstile' };
  return {
    honeypot: false,
    ok: true,
    listingId,
    token,
    fixes: { phone: fixPhone, website: fixWebsite, hours: fixHours, category: oneLine(input.fix_category, 80) },
    owner: { name: ownerName, email: ownerEmail, phone: ownerPhone },
    claimKit: (input.claim_kit || '').trim().toLowerCase() === 'no' ? 'no' : '',
    newsletter: (input.newsletter || '').trim().toLowerCase() === 'yes',
    attribution: sanitizeClaimAttribution(input),
  };
}

export function claimPayload(listing: ClaimListing, parsed: Extract<ClaimParse, { ok: true }>): ClaimPayload | { error: string } {
  const category = normalizeCategoryFix(parsed.fixes.category, listing.category);
  if (!category.ok) return { error: 'category' };
  return {
    ownerName: parsed.owner.name,
    ownerEmail: parsed.owner.email,
    ownerPhone: parsed.owner.phone,
    notes: claimNotes(listing, { ...parsed.fixes, category: category.value }),
    claimKit: parsed.claimKit,
    attribution: parsed.attribution,
  };
}

export async function verifyTurnstile(token: string, secret: string, ip = '', fetchImpl: typeof fetch = fetch) {
  if (!token.trim() || !secret.trim()) return false;
  const body = new URLSearchParams({ secret: secret.trim(), response: token.trim() });
  if (ip.trim()) body.set('remoteip', ip.trim());
  try {
    const response = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!response.ok) return false;
    const data = (await response.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

function missingStore(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /no such column/i.test(message) || /no such table/i.test(message);
}

async function findClaimRowId(db: ClaimDb, listing: ClaimListing) {
  const keys = [listing.businessId, listing.id, listing.slug].map((item) => item.trim()).filter(Boolean);
  const seen = new Set<string>();
  for (const key of keys) {
    const token = key.toLowerCase();
    if (seen.has(token)) continue;
    seen.add(token);
    const row = await db.prepare('SELECT id FROM businesses WHERE id = ? OR slug = ?').bind(key, key).first<{ id: string }>();
    if (row?.id) return row.id;
  }
  if (listing.slug) {
    const row = await db
      .prepare('SELECT id FROM businesses WHERE lower(slug) = lower(?)')
      .bind(listing.slug)
      .first<{ id: string }>();
    if (row?.id) return row.id;
  }
  const name = listing.name.trim();
  if (!name) return '';
  const found = await db
    .prepare('SELECT id, city, claim_status FROM businesses WHERE lower(name) = lower(?)')
    .bind(name)
    .all<{ id: string; city: string; claim_status: string }>();
  const rows = found.results ?? [];
  const town = listing.town.trim().toLowerCase();
  const cityMatches = rows.filter((row) => (row.city || '').trim().toLowerCase() === town);
  const pool = cityMatches.length ? cityMatches : rows;
  if (pool.length === 1) return pool[0].id;
  const pending = pool.filter((row) => row.claim_status === 'pending' || row.claim_status === '');
  if (pending.length === 1) return pending[0].id;
  return '';
}

export async function writeDirectoryClaim(
  db: ClaimDb,
  listing: ClaimListing,
  claim: ClaimPayload,
  at: string,
  newId: () => string,
) {
  try {
    await db
      .prepare(
        'SELECT claimed, claimed_at, owner_name, owner_email, owner_phone, claim_status, claim_notes, claim_utm_source, claim_utm_campaign, claim_listing_slug, claim_heard_from FROM businesses WHERE id = ?',
      )
      .bind('')
      .first();
  } catch (error) {
    if (missingStore(error)) throw new Error('claim columns missing');
    throw error;
  }
  const existingId = await findClaimRowId(db, listing);
  if (existingId) {
    if ((claim.claimKit || '').trim().toLowerCase() === 'no') {
      await db.prepare(featuredClaimUpdateSql).bind(...featuredClaimValues(claim, at, existingId)).run();
    } else {
      await db.prepare(claimUpdateSql).bind(...claimWriteValues(claim, at, existingId)).run();
    }
    return existingId;
  }
  return insertOffDirectoryClaim(db, listing, claim, '', 'listed', at, newId());
}

async function linkedBusinessId(db: ClaimDb, listing: ClaimListing) {
  const keys = [listing.businessId, listing.slug].map((item) => item.trim()).filter((item) => item && !item.startsWith('partner:'));
  for (const key of keys) {
    const row = await db.prepare('SELECT id FROM businesses WHERE id = ? OR lower(slug) = lower(?)').bind(key, key).first<{ id: string }>();
    if (row?.id) return row.id;
  }
  return '';
}

async function insertOffDirectoryClaim(
  db: ClaimDb,
  listing: ClaimListing,
  claim: ClaimPayload,
  businessId: string,
  source: 'partner' | 'featured' | 'listed',
  at: string,
  id: string,
) {
  try {
    await db
      .prepare('SELECT id, claim_utm_source, claim_utm_campaign, claim_listing_slug, claim_heard_from FROM directory_claims WHERE id = ?')
      .bind('')
      .first();
  } catch (error) {
    if (missingStore(error)) throw new Error('claim columns missing');
    throw error;
  }
  await db
    .prepare(offDirectoryClaimSql)
    .bind(
      id,
      listing.id,
      businessId,
      listing.name,
      listing.town,
      listing.category,
      claim.ownerName,
      claim.ownerEmail,
      claim.ownerPhone,
      'pending',
      claim.notes,
      claimStoredKitOk(claim, source),
      source,
      ...claimOutreachValues(claim),
      at,
    )
    .run();
  return id;
}

/**
 * An existing businesses row only gets claim columns. A name with no row goes to
 * directory_claims with kit_ok 1, unless the claim is a partner, Featured, or an explicit
 * claim_kit of no. This never inserts a businesses row and does not call Kit.
 * Partners and Featured set claim_kit to 'no' when the claim updates an existing Featured row.
 */
export async function storeClaim(
  db: ClaimDb,
  listing: ClaimListing,
  claim: ClaimPayload,
  at: string,
  newId: () => string,
) {
  const route = claimRoute(listing);
  if (route === 'partner') {
    const businessId = await linkedBusinessId(db, listing);
    return insertOffDirectoryClaim(db, listing, claim, businessId, 'partner', at, newId());
  }
  if (route === 'featured') {
    if (listing.businessId) {
      const row = await db.prepare('SELECT id FROM businesses WHERE id = ?').bind(listing.businessId).first<{ id: string }>();
      if (row?.id) {
        await db.prepare(featuredClaimUpdateSql).bind(...featuredClaimValues(claim, at, row.id)).run();
        return row.id;
      }
    }
    return insertOffDirectoryClaim(db, listing, claim, '', 'featured', at, newId());
  }
  return writeDirectoryClaim(db, listing, claim, at, newId);
}
