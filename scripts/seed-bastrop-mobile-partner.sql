-- Bastrop Mobile partner setup for D1 `bastropia-businesses`.
-- Do not apply this file until the pull request is merged and Steve approves.
-- D1 was checked on 2026-12-23. There is no existing row for this mechanic.
-- The only nearby name is Bastrop Mobile Homes & RV Parts (bizcc321872bb0d),
-- a different business. This file inserts one listing. It does not update that row.
-- The public directory card comes from src/data/businesses.ts. After this insert,
-- the live directory hides a D1 row whose name matches the partner name, so the
-- card is not duplicated.
--
-- Owner sign-in uses the magic link at /owner. It matches a verified claim
-- when the email equals owner_email or the listing email.
-- bastropmobile.com does not publish an email. owner_email is the TODO
-- placeholder below. Replace TODO_OWNER_EMAIL with the owner's address before
-- the owner can sign in. Do not invent a password. Do not send mail from this file.
--
-- Partner Page checkout grants the Featured tier in src/lib/ownerPlans.ts.
-- This file sets tier to featured. It does not record a Stripe payment.
-- Add a listing_purchases row only after a real paid checkout exists.
--
-- Apply by hand after merge:
--   npx wrangler d1 execute bastropia-businesses --remote --file scripts/seed-bastrop-mobile-partner.sql

INSERT INTO businesses (
  id,
  slug,
  name,
  category,
  city,
  areas,
  phone,
  website,
  email,
  contact,
  address,
  details,
  status,
  created_at,
  updated_at,
  hours,
  daily_special,
  banner_url,
  banner_placement,
  logo_type,
  source,
  last_verified,
  socials,
  in_county,
  tier,
  claimed,
  claimed_at,
  owner_name,
  owner_email,
  owner_phone,
  claim_status,
  claim_notes,
  claim_kit
)
SELECT
  'bizb7a5e0c91d24',
  'bastrop-mobile',
  'Bastrop Mobile',
  'Auto Repairs / Service',
  'Bastrop',
  'Bastrop and surrounding areas',
  '(737) 233-9641',
  'https://bastropmobile.com/',
  '',
  '',
  '167 Ponderosa Rd, Bastrop, TX 78602',
  'Mobile auto repair based at 167 Ponderosa Rd in Bastrop. Roadside service, brakes, maintenance, and equipment repair. Open 24/7. Call (737) 233-9641.',
  'live',
  '2026-12-23T20:30:00.000Z',
  '2026-12-23T20:30:00.000Z',
  'Monday–Sunday, 24/7',
  '',
  '',
  '',
  '',
  'partner',
  '2026-12-23',
  '',
  1,
  'featured',
  1,
  '2026-12-23T20:30:00.000Z',
  '',
  'TODO_OWNER_EMAIL',
  '(737) 233-9641',
  'verified',
  'TODO for Steve: owner_email is the placeholder TODO_OWNER_EMAIL. bastropmobile.com does not publish an email. Replace it before the owner can sign in at /owner. Stripe Partner Page payment is not recorded in this file.',
  'no'
WHERE NOT EXISTS (
  SELECT 1 FROM businesses
  WHERE slug = 'bastrop-mobile'
     OR lower(name) = 'bastrop mobile'
     OR lower(website) LIKE '%bastropmobile.com%'
);
