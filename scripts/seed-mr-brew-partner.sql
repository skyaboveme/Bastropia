-- Mr. Brew Coffee partner setup for D1 `bastropia-businesses`.
-- Do not apply this file until the pull request is merged and Steve approves.
-- This updates the existing live row. It does not insert a second listing.
--
-- Existing row, checked 2026-12-23:
--   id biz1e9ff120101a
--   slug mr-brew-coffee
--   name Mr. Brew Coffee
--
-- Owner sign-in uses the magic link at /owner. It matches a verified claim
-- when the email equals owner_email or the listing email.
-- mrbrewcoffee.com does not publish an email. Leave owner_email blank until
-- Steve adds the owner's address. Do not invent a password. Do not send mail
-- from this file.
--
-- Partner Page checkout grants the Featured tier in src/lib/ownerPlans.ts.
-- This file sets tier to featured. It does not record a Stripe payment.
-- Add a listing_purchases row only after a real paid checkout exists.
--
-- Apply by hand after merge:
--   npx wrangler d1 execute bastropia-businesses --remote --file scripts/seed-mr-brew-partner.sql

UPDATE businesses
SET
  category = 'Coffee / Beverage Shops',
  city = 'Bastrop',
  phone = '(512) 412-6081',
  website = 'https://mrbrewcoffee.com/',
  address = '49 Loop 150 W, Bastrop, TX 78602',
  details = 'Drive-thru coffee shop at 49 Loop 150 W in Bastrop. Espresso, signature lattes, matcha, cold brew, refreshers, and breakfast. Open daily, 6:00 am to 7:00 pm.',
  hours = 'Daily, 6:00 am–7:00 pm',
  status = 'live',
  source = 'd1; chamber; partner',
  last_verified = '2026-12-23',
  socials = '{"instagram":"https://www.instagram.com/mrbrewtx/"}',
  in_county = 1,
  tier = 'featured',
  claimed = 1,
  claimed_at = '2026-12-23T19:00:00.000Z',
  owner_name = 'Jaime Astorga',
  owner_email = '',
  owner_phone = '(512) 412-6081',
  claim_status = 'verified',
  claim_notes = 'TODO for Steve: owner email is not published on mrbrewcoffee.com. Add owner_email before the owner can sign in at /owner. Stripe Partner Page payment is not recorded in this file.',
  claim_kit = 'no',
  updated_at = '2026-12-23T19:00:00.000Z'
WHERE id = 'biz1e9ff120101a'
  AND slug = 'mr-brew-coffee';
