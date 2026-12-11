import { directoryTowns, type City } from '../data/taxonomy.ts';
import { deskAuthorized } from './auth.ts';
import { ownerCookieName, sessionEmail, type SqlDb } from './ownerAuth.ts';

/** Better Auth session cookie. It is not the desk key and not the owner session. */
export const memberCookiePrefix = 'bastropia_member';
export const memberSessionCookie = `${memberCookiePrefix}.session_token`;
export const magicLinkMinutes = 20;

const towns = new Set<string>(directoryTowns);

export function publicName(first: string, last: string) {
  const given = first.trim().replace(/\s+/g, ' ').slice(0, 40);
  const initial = last.trim().replace(/[^A-Za-z]/g, '').charAt(0).toUpperCase();
  if (!given) return initial ? `${initial}.` : 'Member';
  return initial ? `${given} ${initial}.` : given;
}

export function splitDisplayName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return { first: 'Member', last: '' };
  const last = parts.length > 1 ? parts[parts.length - 1].replace(/\.$/, '') : '';
  const first = (parts.length > 1 ? parts.slice(0, -1).join(' ') : parts[0].replace(/\.$/, '')).slice(0, 40);
  return { first: first || 'Member', last };
}

export function memberTown(value: string) {
  const town = value.trim();
  return towns.has(town) ? (town as City) : '';
}

export function isStaffPath(path: string) {
  return (
    path === '/desk' ||
    path.startsWith('/desk/') ||
    path.startsWith('/api/desk') ||
    path === '/owner' ||
    path.startsWith('/owner/') ||
    path.startsWith('/api/owner') ||
    path === '/business' ||
    path.startsWith('/business/')
  );
}

/** A member cookie never counts as desk or owner access. */
export function staffAccess(input: {
  path: string;
  hostname: string;
  deskCookie?: string;
  ownerCookie?: string;
  memberCookie?: string;
  ownerSessionFound: boolean;
}) {
  if (!isStaffPath(input.path)) return 'ignore' as const;
  const publicStaff =
    input.path === '/owner' ||
    input.path === '/business' ||
    input.path === '/api/owner-login' ||
    input.path === '/owner/enter';
  if (publicStaff) return 'ignore' as const;
  if (input.path.startsWith('/desk') || input.path.startsWith('/api/desk')) {
    return deskAuthorized(input.hostname, input.deskCookie) ? ('allow' as const) : ('deny' as const);
  }
  if (input.ownerCookie && input.ownerSessionFound && input.ownerCookie !== input.memberCookie) return 'allow' as const;
  return 'deny' as const;
}

export async function ownerSessionForMemberToken(db: SqlDb, token: string, now: Date) {
  const { hashToken } = await import('./ownerAuth.ts');
  return sessionEmail(db, await hashToken(token), now);
}

export function reviewIsPublic(status: string) {
  return status === 'approved';
}

/** Filing a report does not change the review. */
export function statusAfterReport(reviewStatus: string) {
  return reviewStatus;
}

export function townSetCookies(town: string, secure: boolean) {
  const value = encodeURIComponent(town);
  const maxAge = town ? 60 * 60 * 24 * 365 : 0;
  const base = `Path=/; Max-Age=${maxAge}; SameSite=Lax${secure ? '; Secure' : ''}`;
  return [`bp_town=${value}; ${base}`, `bastropia-city=${value}; ${base}`];
}

export { ownerCookieName };
