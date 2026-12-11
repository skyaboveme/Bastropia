-- Private member profile fields. Nullable so existing accounts stay valid.
-- Run once, by hand, against production D1:
-- npx wrangler d1 execute bastropia-businesses --remote --file migrations/0015_member_profile_fields.sql

ALTER TABLE member_profiles ADD COLUMN display_name TEXT;
ALTER TABLE member_profiles ADD COLUMN zip TEXT;
ALTER TABLE member_profiles ADD COLUMN school_district TEXT;
ALTER TABLE member_profiles ADD COLUMN school_note TEXT;
ALTER TABLE member_profiles ADD COLUMN work_location TEXT;
ALTER TABLE member_profiles ADD COLUMN power_company TEXT;
