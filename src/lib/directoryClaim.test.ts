import assert from 'node:assert/strict';
import test from 'node:test';
import {
  claimNotes,
  claimPayload,
  claimUpdateColumns,
  claimUpdateSql,
  claimWriteValues,
  directoryClaimHref,
  matchClaimListing,
  parseClaimSubmission,
  pendingClaimRow,
  verifyTurnstile,
  writeDirectoryClaim,
  type ClaimDb,
  type ClaimListing,
  type ClaimPayload,
} from './directoryClaim.ts';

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
  assert.deepEqual(claimUpdateColumns(), ['claimed', 'claimed_at', 'owner_name', 'owner_email', 'owner_phone', 'claim_status', 'claim_notes']);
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

test('a new claim row stays pending and leaves the public email empty', () => {
  const row = pendingClaimRow({ ...listing, businessId: '', id: 'chamber:ada', slug: '' });
  assert.equal(row.status, 'pending');
  assert.equal(row.email, '');
  assert.equal(row.contact, '');
  assert.equal(row.phone, listing.phone);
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
          if (sql.includes('id = ? OR slug = ?') || sql.includes('lower(slug)')) {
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
  const id = await writeDirectoryClaim(db, listing, payload as ClaimPayload, '2026-11-30T00:00:00.000Z', async () => {
    inserted = true;
    return { id: 'new' };
  });
  assert.equal(id, 'bizabc123');
  assert.equal(inserted, false);
  const updates = calls.filter((call) => call.sql.startsWith('UPDATE'));
  assert.equal(updates.length, 1);
  assert.equal(updates[0].sql, claimUpdateSql);
  assert.equal(updates[0].values[0], 0);
  assert.equal(updates[0].values[5], 'pending');
  assert.match(String(updates[0].values[6]), /phone: 512-555-0142/);
});

test('a chamber listing with no row inserts a pending claim and does not publish it', async () => {
  const chamber: ClaimListing = { ...listing, id: 'chamber:ada', slug: '', businessId: '', href: 'https://example.com/ada' };
  const { db, calls } = fakeDb(null);
  const inserted: unknown[] = [];
  const id = await writeDirectoryClaim(
    db,
    chamber,
    { ownerName: 'Ada Owner', ownerEmail: 'ada@shop.example', ownerPhone: '', notes: '' },
    '2026-11-30T00:00:00.000Z',
    async (row) => {
      inserted.push(row);
      return { id: 'biznew' };
    },
  );
  assert.equal(id, 'biznew');
  assert.equal(inserted.length, 1);
  assert.equal((inserted[0] as { status: string }).status, 'pending');
  assert.equal((inserted[0] as { email: string }).email, '');
  const updates = calls.filter((call) => call.sql.startsWith('UPDATE'));
  assert.equal(updates.length, 1);
  assert.equal(updates[0].values[7], 'biznew');
  assert.equal(updates[0].values[5], 'pending');
});
