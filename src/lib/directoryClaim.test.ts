import assert from 'node:assert/strict';
import test from 'node:test';
import { bearerMatches, DIRECTORY_CLAIMED_TAG_ID, kitFieldsToCreate, kitUnknownFields, syncVerifiedClaimToKit } from './claimKit.ts';
import {
  claimAttributionSearch,
  claimDeskNotice,
  claimHeardFromChoice,
  claimNotes,
  claimPayload,
  claimRoute,
  claimUpdateColumns,
  claimUpdateSql,
  claimWriteValues,
  directoryClaimHref,
  sanitizeClaimAttribution,
  featuredClaimUpdateSql,
  featuredClaimValues,
  indexRowClaimable,
  matchClaimListing,
  offDirectoryClaimSql,
  parseClaimSubmission,
  showClaimButton,
  storeClaim,
  verifyTurnstile,
  writeDirectoryClaim,
  type ClaimDb,
  type ClaimListing,
  type ClaimPayload,
  type ClaimStatement,
} from './directoryClaim.ts';
import {
  claimKitDecision,
  claimOwnerFirstName,
  verifyBusinessSql,
  verifyOffDirectorySql,
  verifyStoredClaim,
} from './directoryVerify.ts';
import { claimResultRows } from '../scripts/claimSearch.ts';
import './featuredCompOffer.test.ts';

const listing: ClaimListing = {
  id: 'bizabc123',
  slug: 'ada-plumbing',
  name: 'Ada Plumbing',
  town: 'Elgin',
  category: 'Plumbing',
  phone: '(512) 555-0100',
  website: 'https://ada.example',
  hours: 'Mon–Fri 8–5',
  href: '/ada-plumbing',
  businessId: 'bizabc123',
  source: 'listed',
  tier: '',
};

function form(overrides: Record<string, string> = {}) {
  return {
    listing_id: listing.id,
    owner_name: 'Ada Owner',
    owner_email: 'ada@shop.example',
    owner_phone: '512-555-0199',
    represent: 'yes',
    'cf-turnstile-response': 'token',
    ...overrides,
  };
}

test('claim links keep the listing id in the query', () => {
  assert.equal(directoryClaimHref('bizabc123'), '/directory/claim?id=bizabc123');
  assert.equal(directoryClaimHref('partner:BarronHomes'), '/directory/claim?id=partner%3ABarronHomes');
});

test('claim outreach params are sanitized and mapped onto the claim link', () => {
  const kit = sanitizeClaimAttribution({
    utm_source: 'Kit',
    utm_campaign: 'claim-email',
    b: 'Ada-Plumbing',
    heard_from: '',
    extra: '<script>',
  } as { utm_source: string; utm_campaign: string; b: string; heard_from: string });
  assert.deepEqual(kit, {
    utmSource: 'kit',
    utmCampaign: 'claim-email',
    listingSlug: 'ada-plumbing',
    heardFrom: '',
  });
  assert.equal(claimHeardFromChoice(kit, false), 'kit-email');
  assert.equal(claimHeardFromChoice(kit, true), '');
  assert.equal(claimHeardFromChoice({ ...kit, heardFrom: 'friend' }, true), 'friend');
  assert.equal(
    directoryClaimHref('bizabc123', { ...kit, heardFrom: 'kit-email' }),
    '/directory/claim?id=bizabc123&utm_source=kit&utm_campaign=claim-email&b=ada-plumbing&heard_from=kit-email',
  );
  assert.equal(claimAttributionSearch({}), '');

  const junk = sanitizeClaimAttribution({
    utm_source: '<script>alert(1)</script>',
    utm_campaign: 'has spaces',
    b: '../etc/passwd',
    heard_from: 'billboard',
  });
  assert.deepEqual(junk, { utmSource: '', utmCampaign: '', listingSlug: '', heardFrom: '' });
  assert.equal(sanitizeClaimAttribution({ utm_source: 'a'.repeat(80) }).utmSource.length, 64);
  assert.equal(sanitizeClaimAttribution({ b: 'a'.repeat(90) }).listingSlug.length, 80);

  const parsed = parseClaimSubmission(
    form({
      utm_source: 'kit',
      utm_campaign: 'claim-email',
      b: 'ada-plumbing',
      heard_from: 'kit-email',
    }),
  );
  assert.equal(parsed.ok, true);
  if (!parsed.ok || parsed.honeypot) return;
  const payload = claimPayload(listing, parsed);
  assert.equal('error' in payload, false);
  if ('error' in payload) return;
  const values = claimWriteValues(payload, '2026-11-30T00:00:00.000Z', 'bizabc123');
  assert.deepEqual(values.slice(7, 11), ['kit', 'claim-email', 'ada-plumbing', 'kit-email']);
  const notice = claimDeskNotice(listing, payload);
  assert.equal(notice.fields.utm_source, 'kit');
  assert.equal(notice.fields.utm_campaign, 'claim-email');
  assert.equal(notice.fields.listing_slug, 'ada-plumbing');
  assert.equal(notice.fields.heard_from, 'Kit email');
  assert.match(notice.subject, /Ada Plumbing/);
});

test('an unknown id does not match a listing', () => {
  const entry = { ...listing, source: 'listed', town: 'Elgin', website: listing.website };
  assert.equal(matchClaimListing([entry], 'missing'), null);
  assert.equal(matchClaimListing([entry], ''), null);
  const found = matchClaimListing([entry], 'ada-plumbing');
  assert.equal(found?.id, 'bizabc123');
  assert.equal(found?.businessId, 'bizabc123');
  const partner = matchClaimListing(
    [{ ...entry, id: 'partner:BarronHomes', href: '/BarronHomes', source: 'partner', partnerSlug: 'BarronHomes' }],
    'BarronHomes',
  );
  assert.equal(partner?.businessId, '');
  assert.equal(partner?.slug, 'BarronHomes');
});

test('a pending claim stores corrections and not the owner email in notes', () => {
  const notes = claimNotes(listing, {
    phone: '512-555-0142',
    website: 'https://ada.example',
    hours: 'Mon–Sat 9–4',
    category: 'Home Services',
  });
  assert.match(notes, /phone: 512-555-0142/);
  assert.match(notes, /hours: Mon–Sat 9–4/);
  assert.match(notes, /category: Home Services/);
  assert.doesNotMatch(notes, /ada\.example/);
  assert.doesNotMatch(notes, /shop\.example/);
});

test('the claim update does not touch public listing columns', () => {
  assert.deepEqual(claimUpdateColumns(), [
    'claimed',
    'claimed_at',
    'owner_name',
    'owner_email',
    'owner_phone',
    'claim_status',
    'claim_notes',
    'claim_utm_source',
    'claim_utm_campaign',
    'claim_listing_slug',
    'claim_heard_from',
  ]);
  const values = claimWriteValues(
    { ownerName: 'Ada Owner', ownerEmail: 'ada@shop.example', ownerPhone: '512-555-0199', notes: 'phone: 512-555-0142' },
    '2026-11-30T00:00:00.000Z',
    'bizabc123',
  );
  assert.equal(values[0], 0);
  assert.equal(values[5], 'pending');
});

test('honeypot, bad email, and a missing checkbox do not count as a claim', () => {
  assert.equal(parseClaimSubmission(form({ bastro_hp: 'bot' })).honeypot, true);
  const email = parseClaimSubmission(form({ owner_email: 'not-an-email' }));
  assert.equal(email.honeypot, false);
  assert.equal(email.ok, false);
  if (!email.ok && !email.honeypot) assert.equal(email.error, 'email');
  const box = parseClaimSubmission(form({ represent: '' }));
  assert.equal(box.honeypot, false);
  assert.equal(box.ok, false);
  if (!box.ok && !box.honeypot) assert.equal(box.error, 'represent');
});

test('turnstile rejects a missing secret or a failed check', async () => {
  assert.equal(await verifyTurnstile('token', ''), false);
  assert.equal(await verifyTurnstile('', 'secret'), false);
  const failed = await verifyTurnstile('token', 'secret', '', async () => new Response(JSON.stringify({ success: false }), { status: 200 }));
  assert.equal(failed, false);
  const passed = await verifyTurnstile('token', 'secret', '1.2.3.4', async () => new Response(JSON.stringify({ success: true }), { status: 200 }));
  assert.equal(passed, true);
});

test('the claim button stays on a regular card and stays off partners and Featured', () => {
  assert.equal(showClaimButton({ id: 'bizabc', badges: [], tier: '', source: 'listed' }), true);
  assert.equal(showClaimButton({ id: 'bizabc', badges: ['Spotlight'], tier: 'spotlight' }), true);
  assert.equal(showClaimButton({ id: 'bizabc', badges: ['Featured'], tier: 'featured' }), false);
  assert.equal(showClaimButton({ id: 'bizabc', badges: ['Charter Member'], tier: 'charter' }), false);
  assert.equal(showClaimButton({ id: 'partner:BarronHomes', badges: ['Partner'], source: 'partner' }), false);
});

function fakeDb(existing: { id: string; city: string; claim_status: string } | null) {
  const calls: { sql: string; values: unknown[] }[] = [];
  const statement = (sql: string): import('./directoryClaim.ts').ClaimStatement => {
    const bound = (values: unknown[]) => {
      const row: import('./directoryClaim.ts').ClaimStatement = {
        bind() {
          return row;
        },
        async first<T>() {
          if (sql.includes('FROM businesses') && sql.includes('WHERE id = ?') && !sql.includes('OR ') && existing) {
            return { id: existing.id } as T;
          }
          if (sql.includes('id = ? OR slug = ?') || sql.includes('lower(slug) = lower')) {
            return (existing ? { id: existing.id } : null) as T;
          }
          return null as T;
        },
        async all<T>() {
          const results = existing ? [existing] : [];
          return { results } as { results?: T[] };
        },
        async run() {
          calls.push({ sql, values });
          return {};
        },
      };
      return row;
    };
    return {
      bind(...values: unknown[]) {
        if (sql.startsWith('SELECT')) calls.push({ sql, values });
        return bound(values);
      },
      async first() {
        return null;
      },
      async all() {
        return { results: [] };
      },
      async run() {
        return {};
      },
    };
  };
  const db: ClaimDb = { prepare: statement };
  return { db, calls };
}

test('writing a claim on an existing row only updates claim columns', async () => {
  const { db, calls } = fakeDb({ id: 'bizabc123', city: 'Elgin', claim_status: '' });
  let inserted = false;
  const parsed = parseClaimSubmission(form({ fix_phone: '512-555-0142' }));
  assert.equal(parsed.ok, true);
  if (!parsed.ok || parsed.honeypot) return;
  const payload = claimPayload(listing, parsed);
  assert.equal('error' in payload, false);
  const id = await writeDirectoryClaim(db, listing, payload as ClaimPayload, '2026-11-30T00:00:00.000Z', () => 'clm-new');
  assert.equal(id, 'bizabc123');
  assert.equal(inserted, false);
  const updates = calls.filter((call) => call.sql.startsWith('UPDATE'));
  assert.equal(updates.length, 1);
  assert.equal(updates[0].sql, claimUpdateSql);
  assert.equal(updates[0].values[0], 0);
  assert.equal(updates[0].values[5], 'pending');
  assert.match(String(updates[0].values[6]), /phone: 512-555-0142/);
});

test('a name with no businesses row is stored only in directory_claims', async () => {
  const chamber: ClaimListing = { ...listing, id: 'chamber:ada', slug: '', businessId: '', href: 'https://example.com/ada' };
  const { db, calls } = fakeDb(null);
  const id = await storeClaim(
    db,
    chamber,
    { ownerName: 'Ada Owner', ownerEmail: 'ada@shop.example', ownerPhone: '', notes: '' },
    '2026-11-30T00:00:00.000Z',
    () => 'clm-chamber',
  );
  assert.equal(id, 'clm-chamber');
  const writes = calls.filter((call) => call.sql.startsWith('INSERT') || call.sql.startsWith('UPDATE'));
  assert.equal(writes.length, 1);
  assert.equal(writes[0].sql, offDirectoryClaimSql);
  assert.equal(writes[0].sql.includes('INSERT INTO businesses'), false);
  assert.equal(writes[0].values[9], 'pending');
  assert.equal(writes[0].values[11], 1);
  assert.equal(writes[0].values[12], 'listed');
});

const claim: ClaimPayload = {
  ownerName: 'Ada Owner',
  ownerEmail: 'ada@shop.example',
  ownerPhone: '',
  notes: 'phone: 512-555-0142',
};

test('a partner claim never inserts a businesses row and is not for Kit', async () => {
  assert.equal(claimRoute({ ...listing, source: 'partner', id: 'partner:BarronHomes', tier: '' }), 'partner');
  const { db, calls } = fakeDb(null);
  let inserted = false;
  const id = await storeClaim(
    db,
    { ...listing, id: 'partner:BarronHomes', slug: 'BarronHomes', businessId: '', source: 'partner', href: '/BarronHomes' },
    claim,
    '2026-11-30T00:00:00.000Z',
    () => 'clm-partner',
  );
  assert.equal(inserted, false);
  assert.equal(id, 'clm-partner');
  const writes = calls.filter((call) => call.sql.startsWith('INSERT') || call.sql.startsWith('UPDATE'));
  assert.equal(writes.length, 1);
  assert.equal(writes[0].sql, offDirectoryClaimSql);
  assert.equal(writes[0].sql.includes('INSERT INTO businesses'), false);
  assert.equal(writes[0].values[0], 'clm-partner');
  assert.equal(writes[0].values[9], 'pending');
  assert.equal(writes[0].values[11], 0);
  assert.equal(writes[0].values[12], 'partner');
});

test('a featured listing is flagged not for Kit and is not created as a new directory row', async () => {
  assert.equal(claimRoute({ ...listing, tier: 'featured' }), 'featured');
  const existing = fakeDb({ id: 'bizabc123', city: 'Elgin', claim_status: '' });
  let inserted = false;
  const id = await storeClaim(
    existing.db,
    { ...listing, tier: 'featured' },
    claim,
    '2026-11-30T00:00:00.000Z',
    () => 'clm-featured',
  );
  assert.equal(inserted, false);
  assert.equal(id, 'bizabc123');
  const updates = existing.calls.filter((call) => call.sql.startsWith('UPDATE'));
  assert.equal(updates.length, 1);
  assert.equal(updates[0].sql, featuredClaimUpdateSql);
  assert.deepEqual(featuredClaimValues(claim, '2026-11-30T00:00:00.000Z', 'bizabc123'), updates[0].values);
  assert.equal(updates[0].values[0], 0);
  assert.equal(updates[0].values[5], 'pending');
  assert.equal(updates[0].values[7], 'no');

  const missing = fakeDb(null);
  const created = await storeClaim(
    missing.db,
    { ...listing, id: 'biz-missing', businessId: '', tier: 'featured', source: 'listed' },
    claim,
    '2026-11-30T00:00:00.000Z',
    () => 'clm-off',
  );
  assert.equal(created, 'clm-off');
  assert.equal(inserted, false);
  const off = missing.calls.filter((call) => call.sql.startsWith('INSERT'));
  assert.equal(off.length, 1);
  assert.equal(off[0].sql, offDirectoryClaimSql);
  assert.equal(off[0].values[11], 0);
});

test('an index row uses the same claim rule as a directory card', () => {
  assert.equal(indexRowClaimable({ id: 'bizabc', b: '' }), true);
  assert.equal(indexRowClaimable({ id: 'bizabc', b: 'Spotlight' }), true);
  assert.equal(indexRowClaimable({ id: 'bizabc', b: 'Featured' }), false);
  assert.equal(indexRowClaimable({ id: 'bizabc', b: 'Charter Member' }), false);
  assert.equal(indexRowClaimable({ id: 'partner:BarronHomes', b: '', k: 1 }), false);
});

test('the claim search uses the directory matcher and stays empty until there is a query', () => {
  const rows = [
    { id: 'bizabc', n: 'Ada Plumbing', c: 'Plumbing', t: 'Elgin' },
    { id: 'bizfeat', n: 'Ada Plumbing Featured', c: 'Plumbing', t: 'Elgin', b: 'Featured' },
    { id: 'partner:BarronHomes', n: 'Barron Homes', c: 'Custom home builder', t: 'Bastrop', k: 1 },
  ];
  assert.deepEqual(claimResultRows(rows, ''), { rows: [], total: 0 });
  const found = claimResultRows(rows, 'ada plumbing');
  assert.equal(found.total >= 2, true);
  assert.equal(found.rows.some((row) => row.id === 'bizabc'), true);
  assert.equal(found.rows.some((row) => row.id === 'bizfeat'), true);
  assert.equal(indexRowClaimable(found.rows.find((row) => row.id === 'bizfeat') || { id: 'bizfeat', b: 'Featured' }), false);
});

test('a listed claim opts out of Kit only when claim_kit is no', async () => {
  const opted = parseClaimSubmission(form({ claim_kit: 'no' }));
  assert.equal(opted.ok, true);
  if (!opted.ok || opted.honeypot) return;
  assert.equal(opted.claimKit, 'no');
  const payload = claimPayload(listing, opted);
  assert.equal('error' in payload, false);
  if ('error' in payload) return;
  assert.equal(payload.claimKit, 'no');
  const { db, calls } = fakeDb(null);
  const chamber: ClaimListing = { ...listing, id: 'chamber:ada', slug: '', businessId: '', href: 'https://example.com/ada' };
  await storeClaim(db, chamber, payload, '2026-11-30T00:00:00.000Z', () => 'clm-out');
  const insert = calls.find((call) => call.sql.startsWith('INSERT'));
  assert.equal(insert?.values[11], 0);

  const existing = fakeDb({ id: 'bizabc123', city: 'Elgin', claim_status: '' });
  await writeDirectoryClaim(existing.db, listing, payload, '2026-11-30T00:00:00.000Z', () => 'clm-out');
  const update = existing.calls.find((call) => call.sql.startsWith('UPDATE'));
  assert.equal(update?.sql, featuredClaimUpdateSql);
  assert.equal(update?.values[7], 'no');
});

test('Kit is skipped for kit_ok 0 and claim_kit no, and the first name is the first word', () => {
  assert.equal(claimKitDecision({ claimKit: '' }), 'sync');
  assert.equal(claimKitDecision({ claimKit: 'no' }), 'skip');
  assert.equal(claimKitDecision({ claimKit: 'NO' }), 'skip');
  assert.equal(claimKitDecision({ kitOk: 0 }), 'skip');
  assert.equal(claimKitDecision({ kitOk: '0' }), 'skip');
  assert.equal(claimKitDecision({ kitOk: 1 }), 'sync');
  assert.equal(claimKitDecision({}), 'sync');
  assert.equal(claimOwnerFirstName('Ada Owner'), 'Ada');
  assert.equal(claimOwnerFirstName('  Mary-Jane Smith '), 'Mary-Jane');
});

test('verify sets claimed and claim_status and does not rewrite the public listing', async () => {
  assert.equal(verifyBusinessSql.includes('phone'), false);
  assert.equal(verifyBusinessSql.includes('website'), false);
  assert.equal(verifyBusinessSql.includes('hours'), false);
  assert.equal(verifyBusinessSql.includes('category'), false);
  assert.equal(verifyBusinessSql.includes('claim_kit'), false);
  assert.equal(verifyOffDirectorySql.includes('kit_ok'), false);
  const { db, calls } = verifyDb({
    businesses: [{ id: 'bizabc123', name: 'Ada Plumbing', slug: 'ada-plumbing', city: 'Elgin', category: 'Plumbing', owner_name: 'Ada Owner', owner_email: 'ada@shop.example', claim_kit: '' }],
  });
  const verified = await verifyStoredClaim(db, 'bizabc123');
  assert.equal(verified && verified !== 'columns' && verified.kit, 'sync');
  assert.equal(verified && verified !== 'columns' && verified.claimed, 1);
  assert.equal(verified && verified !== 'columns' && verified.listingUrl, 'https://bastropia.com/ada-plumbing');
  assert.equal(verified && verified !== 'columns' && verified.claimUrl, 'https://bastropia.com/directory/claim?id=bizabc123');
  const updates = calls.filter((call) => call.sql.startsWith('UPDATE'));
  assert.equal(updates.length, 1);
  assert.equal(updates[0].sql, verifyBusinessSql);

  const featured = verifyDb({
    businesses: [{ id: 'bizabc123', name: 'Ada Plumbing', slug: 'ada-plumbing', city: 'Elgin', category: 'Plumbing', owner_name: 'Ada Owner', owner_email: 'ada@shop.example', claim_kit: 'no' }],
  });
  const skipped = await verifyStoredClaim(featured.db, 'bizabc123');
  assert.equal(skipped && skipped !== 'columns' && skipped.kit, 'skip');
  assert.equal(skipped && skipped !== 'columns' && skipped.claimed, 1);
});

test('an off-directory claim is verified without a claimed flag and stays out of Kit while kit_ok is 0', async () => {
  const { db, calls } = verifyDb({
    claims: [{ id: 'clm-off', listing_id: 'chamber:ada', business_id: '', name: 'Ada Plumbing', town: 'Elgin', category: 'Plumbing', owner_name: 'Ada Owner', owner_email: 'ada@shop.example', kit_ok: 0 }],
  });
  const verified = await verifyStoredClaim(db, 'clm-off');
  assert.equal(verified && verified !== 'columns' && verified.store, 'directory_claims');
  assert.equal(verified && verified !== 'columns' && verified.claimed, 0);
  assert.equal(verified && verified !== 'columns' && verified.kit, 'skip');
  const updates = calls.filter((call) => call.sql.startsWith('UPDATE'));
  assert.equal(updates.length, 1);
  assert.equal(updates[0].sql, verifyOffDirectorySql);
  assert.equal(calls.some((call) => call.sql.startsWith('UPDATE businesses')), false);
  assert.equal(await verifyStoredClaim(db, 'missing'), null);

  const eligible = verifyDb({
    claims: [{ id: 'clm-on', listing_id: 'maps:ada', business_id: '', name: 'Ada Plumbing', town: 'Elgin', category: 'Plumbing', owner_name: 'Ada Owner', owner_email: 'ada@shop.example', kit_ok: 1 }],
  });
  const synced = await verifyStoredClaim(eligible.db, 'clm-on');
  assert.equal(synced && synced !== 'columns' && synced.kit, 'sync');
  assert.equal(synced && synced !== 'columns' && synced.claimed, 0);
});

test('the desk bearer token has to match the whole secret', () => {
  assert.equal(bearerMatches('Bearer desk-key', 'desk-key'), true);
  assert.equal(bearerMatches('Bearer desk-key', 'other-key'), false);
  assert.equal(bearerMatches('Bearer desk-key', ''), false);
  assert.equal(bearerMatches(null, 'desk-key'), false);
});

test('Kit warnings name the missing custom field keys', () => {
  assert.deepEqual(kitUnknownFields({ warnings: ['Unknown custom field key: town'] }, ['town', 'category']), ['town']);
  assert.deepEqual(kitUnknownFields({ subscriber: { id: 1 } }, ['town']), []);
  assert.deepEqual(kitFieldsToCreate({ errors: ['Email address is invalid'] }, ['town'], 422), []);
  assert.deepEqual(kitFieldsToCreate({ errors: ['Unknown custom field: town'] }, ['town', 'category'], 422), ['town']);
});

test('a verified claim upserts the owner and tags directory-claimed, and a Kit failure does not throw', async () => {
  const calls: { url: string; body: string; key: string }[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    calls.push({ url, body: String(init?.body || ''), key: headers.get('X-Kit-Api-Key') || '' });
    if (url.endsWith('/subscribers') && calls.filter((call) => call.url.endsWith('/subscribers')).length === 1) {
      return new Response(JSON.stringify({ subscriber: { id: 41, fields: {} }, warnings: ['Unknown custom field key: town'] }), { status: 201 });
    }
    if (url.endsWith('/custom_fields')) return new Response(JSON.stringify({ custom_field: { key: 'town', label: 'town' } }), { status: 201 });
    if (url.endsWith('/subscribers')) return new Response(JSON.stringify({ subscriber: { id: 41, fields: { town: 'Elgin' } } }), { status: 200 });
    if (url === `https://api.kit.com/v4/tags/${DIRECTORY_CLAIMED_TAG_ID}/subscribers/41`) {
      return new Response(JSON.stringify({ subscriber: { id: 41 } }), { status: 201 });
    }
    return new Response('no', { status: 404 });
  };
  const result = await syncVerifiedClaimToKit(
    {
      email: 'ada@shop.example',
      firstName: 'Ada',
      fields: { business_name: 'Ada Plumbing', listing_url: 'https://bastropia.com/ada-plumbing', claim_url: 'https://bastropia.com/directory/claim?id=bizabc123', town: 'Elgin', category: 'Plumbing' },
    },
    'test-kit-key',
    fetchImpl,
  );
  assert.equal(result, 'ok');
  assert.equal(calls[0].key, 'test-kit-key');
  assert.equal(calls.some((call) => call.url.includes(String(DIRECTORY_CLAIMED_TAG_ID))), true);
  const subscriber = JSON.parse(calls[0].body) as { email_address: string; first_name: string; fields: { town: string } };
  assert.equal(subscriber.email_address, 'ada@shop.example');
  assert.equal(subscriber.first_name, 'Ada');
  assert.equal(subscriber.fields.town, 'Elgin');
  assert.equal(JSON.parse(calls.find((call) => call.url.endsWith('/custom_fields'))?.body || '{}').label, 'town');
  assert.equal(calls.some((call) => /\/forms|\/sequences|\/automations|2992974|2353482/.test(call.url)), false);
  const failed = await syncVerifiedClaimToKit(
    { email: 'ada@shop.example', firstName: 'Ada', fields: { town: 'Elgin' } },
    'test-kit-key',
    async () => new Response('no', { status: 500 }),
  );
  assert.equal(failed, 'failed');
});

function verifyDb(seed: { businesses?: Record<string, string | number>[]; claims?: Record<string, string | number>[] }) {
  const calls: { sql: string; values: unknown[] }[] = [];
  const businesses = (seed.businesses || []).map((row) => ({ ...row }));
  const claims = (seed.claims || []).map((row) => ({ ...row }));
  const statement = (sql: string): ClaimStatement => {
    let values: unknown[] = [];
    const api: ClaimStatement = {
      bind(...next: unknown[]) {
        values = next;
        return api;
      },
      async first<T>() {
        calls.push({ sql, values });
        if (/FROM businesses/i.test(sql)) {
          const row = businesses.find((item) => item.id === values[0]);
          return (row || null) as T;
        }
        if (/FROM directory_claims/i.test(sql)) {
          const row = claims.find((item) => item.id === values[0]);
          return (row || null) as T;
        }
        return null as T;
      },
      async all() {
        return { results: [] };
      },
      async run() {
        calls.push({ sql, values });
        return {};
      },
    };
    return api;
  };
  const db: ClaimDb = { prepare: statement };
  return { db, calls };
}
