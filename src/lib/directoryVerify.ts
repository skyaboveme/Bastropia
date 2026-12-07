import { siteUrl } from '../data/site.ts';
import {
  directoryClaimHref,
  emptyClaimAttribution,
  sanitizeClaimAttribution,
  type ClaimAttribution,
  type ClaimDb,
} from './directoryClaim.ts';

/** A verified businesses row. Public listing columns stay out of this statement. */
export const verifyBusinessSql = "UPDATE businesses SET claimed = 1, claim_status = 'verified' WHERE id = ?";

export const verifyBusinessSelectSql =
  'SELECT id, name, slug, city, category, owner_name, owner_email, claim_kit FROM businesses WHERE id = ?';

export const verifyBusinessSelectLegacySql =
  'SELECT id, name, slug, city, category, owner_name, owner_email FROM businesses WHERE id = ?';

/** directory_claims has no claimed column. kit_ok stays as it was stored. */
export const verifyOffDirectorySql = "UPDATE directory_claims SET claim_status = 'verified' WHERE id = ?";

export const verifyOffDirectorySelectSql =
  'SELECT id, listing_id, business_id, name, town, category, owner_name, owner_email, kit_ok FROM directory_claims WHERE id = ?';

export type VerifiedClaim = {
  id: string;
  store: 'businesses' | 'directory_claims';
  name: string;
  town: string;
  category: string;
  ownerName: string;
  ownerEmail: string;
  listingUrl: string;
  claimUrl: string;
  kit: 'sync' | 'skip';
  /** 1 when a businesses row was marked claimed. Off-directory claims have no claimed column. */
  claimed: 0 | 1;
  utmSource: string;
  utmCampaign: string;
  listingSlug: string;
  heardFrom: string;
};

type BusinessClaimRow = {
  id: string;
  name: string;
  slug: string;
  city: string;
  category: string;
  owner_name: string;
  owner_email: string;
  claim_kit?: string | null;
};

type OffClaimRow = {
  id: string;
  listing_id: string;
  business_id: string;
  name: string;
  town: string;
  category: string;
  owner_name: string;
  owner_email: string;
  kit_ok: number | string | null;
};

/** Skip Kit for an explicit opt-out. kit_ok 0 is partner, Featured, or claim_kit no. kit_ok 1 syncs. */
export function claimKitDecision(row: { kitOk?: number | string | null; claimKit?: string | null }) {
  if (row.kitOk === 0 || row.kitOk === '0') return 'skip' as const;
  if ((row.claimKit ?? '').trim().toLowerCase() === 'no') return 'skip' as const;
  return 'sync' as const;
}

export function claimOwnerFirstName(name: string) {
  return name.trim().split(/\s+/)[0]?.slice(0, 80) || '';
}

export function claimAbsoluteUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${siteUrl}${suffix}`;
}

function missingStore(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /no such column/i.test(message) || /no such table/i.test(message);
}

function listingUrlFor(slug: string, fallback: string) {
  const clean = slug.trim().replace(/^\/+/, '');
  if (!clean || clean.includes('/') || clean.includes(':') || clean.includes('?')) return fallback;
  return claimAbsoluteUrl(`/${clean}`);
}

/**
 * Marks one claim verified. Does not call Kit and does not change the public listing.
 * Returns 'columns' when the claim columns are not on this database yet.
 */
export async function verifyStoredClaim(db: ClaimDb, rawId: string): Promise<VerifiedClaim | 'columns' | null> {
  const id = rawId.trim().slice(0, 300);
  if (!id) return null;
  const business = await readBusinessClaim(db, id);
  if (business === 'columns') return 'columns';
  if (business) {
    try {
      await db.prepare(verifyBusinessSql).bind(business.id).run();
    } catch (error) {
      if (missingStore(error)) return 'columns';
      throw error;
    }
    const claimUrl = claimAbsoluteUrl(directoryClaimHref(business.id));
    const outreach = await readClaimOutreach(db, 'businesses', business.id);
    return {
      id: business.id,
      store: 'businesses',
      name: business.name || '',
      town: business.city || '',
      category: business.category || '',
      ownerName: business.owner_name || '',
      ownerEmail: business.owner_email || '',
      listingUrl: listingUrlFor(business.slug || '', claimUrl),
      claimUrl,
      kit: claimKitDecision({ claimKit: business.claim_kit }),
      claimed: 1,
      ...outreachFields(outreach),
    };
  }
  const off = await readOffClaim(db, id);
  if (!off) return null;
  try {
    await db.prepare(verifyOffDirectorySql).bind(off.id).run();
  } catch (error) {
    if (missingStore(error)) return 'columns';
    throw error;
  }
  const claimUrl = claimAbsoluteUrl(directoryClaimHref(off.listing_id || off.id));
  const outreach = await readClaimOutreach(db, 'directory_claims', off.id);
  let slug = '';
  if (off.business_id) {
    try {
      const linked = await db.prepare('SELECT slug FROM businesses WHERE id = ?').bind(off.business_id).first<{ slug: string }>();
      slug = linked?.slug || '';
    } catch {
      slug = '';
    }
  }
  return {
    id: off.id,
    store: 'directory_claims',
    name: off.name || '',
    town: off.town || '',
    category: off.category || '',
    ownerName: off.owner_name || '',
    ownerEmail: off.owner_email || '',
    listingUrl: listingUrlFor(slug, claimUrl),
    claimUrl,
    kit: claimKitDecision({ kitOk: off.kit_ok }),
    claimed: 0,
    ...outreachFields(outreach),
  };
}

function outreachFields(attr: ClaimAttribution) {
  return {
    utmSource: attr.utmSource,
    utmCampaign: attr.utmCampaign,
    listingSlug: attr.listingSlug,
    heardFrom: attr.heardFrom,
  };
}

async function readClaimOutreach(db: ClaimDb, table: 'businesses' | 'directory_claims', id: string): Promise<ClaimAttribution> {
  const sql =
    table === 'businesses'
      ? 'SELECT claim_utm_source, claim_utm_campaign, claim_listing_slug, claim_heard_from FROM businesses WHERE id = ?'
      : 'SELECT claim_utm_source, claim_utm_campaign, claim_listing_slug, claim_heard_from FROM directory_claims WHERE id = ?';
  try {
    const row = await db.prepare(sql).bind(id).first<{
      claim_utm_source?: string | null;
      claim_utm_campaign?: string | null;
      claim_listing_slug?: string | null;
      claim_heard_from?: string | null;
    }>();
    return sanitizeClaimAttribution({
      utm_source: row?.claim_utm_source || '',
      utm_campaign: row?.claim_utm_campaign || '',
      b: row?.claim_listing_slug || '',
      heard_from: row?.claim_heard_from || '',
    });
  } catch (error) {
    if (missingStore(error)) return emptyClaimAttribution;
    throw error;
  }
}

async function readBusinessClaim(db: ClaimDb, id: string): Promise<BusinessClaimRow | 'columns' | null> {
  try {
    return await db.prepare(verifyBusinessSelectSql).bind(id).first<BusinessClaimRow>();
  } catch (error) {
    if (!missingStore(error)) throw error;
    const message = error instanceof Error ? error.message : String(error);
    if (!/claim_kit/i.test(message)) return 'columns';
    try {
      return await db.prepare(verifyBusinessSelectLegacySql).bind(id).first<BusinessClaimRow>();
    } catch (again) {
      if (missingStore(again)) return 'columns';
      throw again;
    }
  }
}

async function readOffClaim(db: ClaimDb, id: string) {
  try {
    return await db.prepare(verifyOffDirectorySelectSql).bind(id).first<OffClaimRow>();
  } catch (error) {
    if (missingStore(error)) return null;
    throw error;
  }
}
