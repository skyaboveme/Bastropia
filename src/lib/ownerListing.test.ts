import assert from 'node:assert/strict';
import test from 'node:test';
import { showClaimButton } from './directoryClaim.ts';
import { listingFields, ownerVerifiedClaim } from './ownerListing.ts';

test('a verified claim or a claimed flag counts as owner verified', () => {
  assert.equal(ownerVerifiedClaim({ claimStatus: 'verified', claimed: 1 }), true);
  assert.equal(ownerVerifiedClaim({ claimStatus: 'verified', claimed: 0 }), true);
  assert.equal(ownerVerifiedClaim({ claimStatus: 'pending', claimed: 0 }), false);
  assert.equal(ownerVerifiedClaim({ claimStatus: '', claimed: 1 }), true);
  assert.equal(ownerVerifiedClaim({}), false);
});

test('a claimed blank address is not filled from Maps', () => {
  const owned = listingFields({
    owned: true,
    phone: '',
    website: '',
    address: '',
    hours: '',
    mapsPhone: '(512) 761-7378',
    mapsWebsite: 'https://maps.example',
    mapsAddress: '2 Depot St Ste D, Elgin, TX 78621',
    mapsHours: true,
    phoneOverride: '512-000-0000',
  });
  assert.equal(owned.address, '');
  assert.equal(owned.phone, '');
  assert.equal(owned.website, '');
  assert.equal(owned.hours, '');
  assert.equal(owned.addressFromMaps, false);
  assert.equal(owned.hoursFromMaps, false);
  const open = listingFields({
    owned: false,
    address: '',
    mapsAddress: '2 Depot St Ste D, Elgin, TX 78621',
    phone: '512-555-0100',
  });
  assert.equal(open.address, '2 Depot St Ste D, Elgin, TX 78621');
  assert.equal(open.phone, '512-555-0100');
});

test('a verified listing does not show the claim button', () => {
  assert.equal(showClaimButton({ id: 'biz1', ownerVerified: true }), false);
  assert.equal(showClaimButton({ id: 'maps:martinez-professional-construction', ownerVerified: true }), false);
  assert.equal(showClaimButton({ id: 'biz1' }), true);
});
