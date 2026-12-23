-- Bastrop Mobile partner setup for D1 `bastropia-businesses`.
-- Do not apply this file until the pull request is merged and Steve approves.
-- Checked 2026-12-23: no live row for this mechanic. The only nearby name is
-- Bastrop Mobile Homes & RV Parts (id bizcc321872bb0d), a different business.
-- This file inserts one listing. It does not touch that RV-parts row.
-- If a Bastrop Mobile row is added before this runs, the INSERT is skipped
-- and the UPDATE below marks that existing row instead of adding a second one.
--
-- Owner sign-in uses the magic link at /owner. It matches a verified claim
-- when the email equals owner_email or the listing email.
-- bastropmobile.com does not print an owner email on the contact page.
-- The contact form posts to a mailbox named in the page source. Leave
-- owner_email blank until Steve confirms the owner's address.
-- TODO for Steve: set owner_email before the owner can sign in at /owner.
-- Do not invent a password. Do not send mail from this file.
--
-- Partner Page checkout grants the Featured tier in src/lib/ownerPlans.ts.
-- This file sets tier to featured. It does not record a Stripe payment.
-- Add a listing_purchases row only after a real paid checkout exists.
--
-- Apply by hand after merge:
--   npx wrangler d1 execute bastropia-businesses --remote --file scripts/seed-bastrop-mobile-partner.sql

UPDATE businesses
SET
  category = 'Auto Repairs / Service',
  city = 'Bastrop',
  phone = '(737) 233-9641',
  website = 'https://bastropmobile.com/',
  address = '167 Ponderosa Rd, Bastrop, TX 78602',
  details = 'Mobile repair based at 167 Ponderosa Rd in Bastrop. On-site auto repair, roadside service, brakes, transmission, and maintenance. Open 24 hours, Monday through Sunday.',
  hours = 'Monday–Sunday, 24 hours',
  status = 'live',
  source = 'd1; partner',
  last_verified = '2026-12-23',
  socials = '',
  in_county = 1,
  tier = 'featured',
  claimed = 1,
  claimed_at = '2026-12-23T20:30:00.000Z',
  owner_name = '',
  owner_email = '',
  owner_phone = '(737) 233-9641',
  claim_status = 'verified',
  claim_notes = 'TODO for Steve: owner email is not confirmed. Add owner_email before the owner can sign in at /owner. Stripe Partner Page payment is not recorded in this file.',
  claim_kit = 'no',
  updated_at = '2026-12-23T20:30:00.000Z'
WHERE slug = 'bastrop-mobile'
   OR name = 'Bastrop Mobile';

INSERT INTO businesses (
  id, slug, name, category, city, areas, phone, website, email, contact,
  address, details, status, created_at, updated_at, hours, daily_special,
  banner_url, banner_placement, logo_type, source, last_verified, socials,
  in_county, tier, claimed, claimed_at, owner_name, owner_email, owner_phone,
  claim_status, claim_notes, claim_kit
)
SELECT
  'bizbastropmobile01',
  'bastrop-mobile',
  'Bastrop Mobile',
  'Auto Repairs / Service',
  'Bastrop',
  'Bastrop and surrounding communities',
  '(737) 233-9641',
  'https://bastropmobile.com/',
  '',
  '',
  '167 Ponderosa Rd, Bastrop, TX 78602',
  'Mobile repair based at 167 Ponderosa Rd in Bastrop. On-site auto repair, roadside service, brakes, transmission, and maintenance. Open 24 hours, Monday through Sunday.',
  'live',
  '2026-12-23T20:30:00.000Z',
  '2026-12-23T20:30:00.000Z',
  'Monday–Sunday, 24 hours',
  '',
  '',
  '',
  '',
  'd1; partner',
  '2026-12-23',
  '',
  1,
  'featured',
  1,
  '2026-12-23T20:30:00.000Z',
  '',
  '',
  '(737) 233-9641',
  'verified',
  'TODO for Steve: owner email is not confirmed. Add owner_email before the owner can sign in at /owner. Stripe Partner Page payment is not recorded in this file.',
  'no'
WHERE NOT EXISTS (
  SELECT 1 FROM businesses
  WHERE slug = 'bastrop-mobile'
     OR name = 'Bastrop Mobile'
);
