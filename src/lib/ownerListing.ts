/** A verified claim, or the claimed flag the verify step sets on a businesses row. */
export function ownerVerifiedClaim(input: { claimed?: unknown; claimStatus?: unknown }) {
  const status = String(input.claimStatus ?? '').trim().toLowerCase();
  if (status === 'verified') return true;
  return input.claimed === 1 || input.claimed === '1';
}

export type ListingFields = {
  phone: string;
  website: string;
  address: string;
  hours: string;
  phoneFromMaps: boolean;
  websiteFromMaps: boolean;
  addressFromMaps: boolean;
  hoursFromMaps: boolean;
};

/**
 * A claimed listing keeps the D1 values, including blanks.
 * A blank address means no street. Maps and the Google phone override fill only unclaimed rows.
 */
export function listingFields(input: {
  owned: boolean;
  phone?: string | null;
  website?: string | null;
  address?: string | null;
  hours?: string | null;
  mapsPhone?: string | null;
  mapsWebsite?: string | null;
  mapsAddress?: string | null;
  mapsHours?: boolean;
  phoneOverride?: string | null;
}): ListingFields {
  const phone = String(input.phone || '').trim();
  const website = String(input.website || '').trim();
  const address = String(input.address || '').trim();
  const hours = String(input.hours || '').trim();
  if (input.owned) {
    return {
      phone,
      website,
      address,
      hours,
      phoneFromMaps: false,
      websiteFromMaps: false,
      addressFromMaps: false,
      hoursFromMaps: false,
    };
  }
  const override = String(input.phoneOverride || '').trim();
  const nextPhone = override || phone || String(input.mapsPhone || '').trim();
  const nextWebsite = website || String(input.mapsWebsite || '').trim();
  const nextAddress = address || String(input.mapsAddress || '').trim();
  return {
    phone: nextPhone,
    website: nextWebsite,
    address: nextAddress,
    hours,
    phoneFromMaps: Boolean(override) || (!phone && Boolean(nextPhone)),
    websiteFromMaps: !website && Boolean(nextWebsite),
    addressFromMaps: !address && Boolean(nextAddress),
    hoursFromMaps: !hours && Boolean(input.mapsHours),
  };
}
