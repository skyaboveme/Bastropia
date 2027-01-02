import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { bearerMatches, readSecret, secretMatches, syncVerifiedClaimToKit } from '../../lib/claimKit';
import { validEmail } from '../../lib/directoryClaim';
import { claimOwnerFirstName } from '../../lib/directoryVerify';
import { verifyDirectoryClaim } from '../../lib/businessDb';
import { grantFeaturedCompIfQualified, type OfferDb } from '../../lib/featuredCompOffer';
import { isLocalHost } from '../../lib/auth';

export const prerender = false;

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function deskKey() {
  return readSecret((env as { BASTROPIA_DESK_KEY?: string }).BASTROPIA_DESK_KEY, process.env.BASTROPIA_DESK_KEY);
}

function kitKey() {
  return readSecret((env as { KIT_API_KEY?: string }).KIT_API_KEY, process.env.KIT_API_KEY);
}

function authorized(request: Request, hostname: string, cookie: string | undefined) {
  const key = deskKey();
  if (bearerMatches(request.headers.get('authorization'), key)) return true;
  if (!key) return isLocalHost(hostname);
  return Boolean(cookie) && secretMatches(cookie || '', key);
}

async function claimId(request: Request) {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) {
    const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
    return String(body?.id || '');
  }
  try {
    const form = await request.formData();
    return String(form.get('id') || '');
  } catch {
    return '';
  }
}

/**
 * Desk verify. POST /api/directory-claim-verify
 * Authorization: Bearer <BASTROPIA_DESK_KEY>, or the bastropia_desk cookie.
 * Body: { "id": "<businesses.id or directory_claims.id>" }
 * Kit runs only after the row is verified, and only when it is not kit_ok 0 or claim_kit no.
 */
export const POST: APIRoute = async ({ request, cookies, url }) => {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > 8_000) return json({ ok: false, error: 'form' }, 413);
  if (!authorized(request, url.hostname, cookies.get('bastropia_desk')?.value)) return json({ ok: false, error: 'auth' }, 401);
  const id = (await claimId(request)).trim().slice(0, 300);
  if (!id) return json({ ok: false, error: 'id' }, 400);
  let claim;
  try {
    claim = await verifyDirectoryClaim(id);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'database unavailable') return json({ ok: false, error: 'database' }, 503);
    return json({ ok: false, error: 'save' }, 500);
  }
  if (claim === 'columns') return json({ ok: false, error: 'columns' }, 409);
  if (!claim) return json({ ok: false, error: 'missing' }, 404);

  let kit: 'ok' | 'failed' | 'skipped' | 'no-key' | 'no-email' = 'skipped';
  if (claim.kit === 'sync') {
    const email = validEmail(claim.ownerEmail);
    if (!email) {
      kit = 'no-email';
      console.warn('directory claim verified; Kit upsert skipped because the owner email is missing', claim.id);
    } else {
      const key = kitKey();
      if (!key) {
        kit = 'no-key';
        console.warn('directory claim verified; Kit upsert skipped because KIT_API_KEY is not set', claim.id);
      } else {
        kit = await syncVerifiedClaimToKit(
          {
            email,
            firstName: claimOwnerFirstName(claim.ownerName),
            fields: {
              business_name: claim.name,
              listing_url: claim.listingUrl,
              claim_url: claim.claimUrl,
              town: claim.town,
              category: claim.category,
            },
          },
          key,
        );
        if (kit === 'failed') console.error('directory claim verified; Kit upsert failed', claim.id);
      }
    }
  }

  let featuredComp: { granted: boolean; reason: string; approval: string; until: string } = {
    granted: false,
    reason: 'skipped',
    approval: '',
    until: '',
  };
  const db = (env as { DB?: OfferDb }).DB;
  if (db && claim.store === 'businesses') {
    featuredComp = await grantFeaturedCompIfQualified(db, claim.id, {
      now: new Date().toISOString(),
      kitKey: kitKey(),
    }).catch(() => ({ granted: false, reason: 'save', approval: '', until: '' }));
  }

  return json({
    ok: true,
    id: claim.id,
    store: claim.store,
    claimed: claim.claimed,
    claim_status: 'verified',
    kit,
    utm_source: claim.utmSource,
    utm_campaign: claim.utmCampaign,
    listing_slug: claim.listingSlug,
    heard_from: claim.heardFrom,
    featured_comp: featuredComp.granted,
    featured_comp_reason: featuredComp.reason,
    featured_comp_until: featuredComp.until,
    approval_message: featuredComp.approval,
  });
};
