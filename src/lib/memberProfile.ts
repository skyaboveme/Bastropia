import { cities, type City } from '../data/taxonomy.ts';
import { townByName } from '../data/towns.ts';
import { publicName, splitDisplayName } from './memberGate.ts';

/** Same four districts as the school status page. */
export const schoolDistricts = [
  { id: 'Bastrop ISD', href: 'https://www.bisdtx.org/' },
  { id: 'Elgin ISD', href: 'https://www.elginisd.net/' },
  { id: 'Smithville ISD', href: 'https://www.smithvilleisd.org/' },
  { id: 'McDade ISD', href: 'https://www.mcdadeisd.com/' },
] as const;

export const schoolNone = 'None / not applicable';
export const schoolChoices = [...schoolDistricts.map((district) => district.id), schoolNone] as const;

export const powerCompanies = [
  { id: 'Bluebonnet Electric Cooperative', href: 'https://www.bluebonnet.coop/outages', live: true },
  { id: 'Bastrop Power & Light', href: 'https://bastrop.smartcmobile.com/portal/outeroutage.aspx', live: false },
  { id: 'City of Smithville', href: 'https://www.ci.smithville.tx.us/208/Report-an-Issue---SeeClickFix', live: false },
  { id: 'Oncor', href: 'https://www.oncor.com/outages/', live: false },
  { id: 'Austin Energy', href: 'https://outagemap.austinenergy.com/', live: false },
  { id: 'Other', href: '', live: false },
] as const;

export type PowerCompanyId = (typeof powerCompanies)[number]['id'];
export type SchoolChoice = (typeof schoolChoices)[number];

export type ProfileInput = {
  name: string;
  town: string;
  zip: string;
  school_district: string;
  school_note: string;
  work_location: string;
  power_company: string;
};

export type ProfileError = 'name' | 'town' | 'zip' | 'school' | 'power' | 'work';

const privateKeys = ['display_name', 'zip', 'school_district', 'school_note', 'work_location', 'power_company'] as const;

export function cleanLine(value: string, max: number) {
  return value.trim().replace(/\s+/g, ' ').slice(0, max);
}

export function validMemberName(value: string) {
  const name = cleanLine(value, 80);
  return name.length >= 1 && name.length <= 80 && /\p{L}/u.test(name);
}

export function validZip(value: string) {
  return /^\d{5}$/.test(value.trim());
}

export function memberCity(value: string) {
  const town = value.trim();
  return (cities as readonly string[]).includes(town) ? (town as City) : '';
}

export function onboardingComplete(profile: { name: string; town: string; zip: string } | null | undefined) {
  if (!profile) return false;
  return validMemberName(profile.name) && Boolean(memberCity(profile.town)) && validZip(profile.zip);
}

/** Skip the gate when the new columns are not on the database yet. */
export function shouldOnboard(profile: { name: string; town: string; zip: string; fieldsReady: boolean } | null) {
  if (!profile) return true;
  if (!profile.fieldsReady) return false;
  return !onboardingComplete(profile);
}

export function profileNamePrefill(profile: { display_name?: string; first_name?: string } | null, sessionName: string) {
  const saved = profile?.display_name?.trim();
  if (saved) return saved;
  const session = sessionName.trim();
  if (session) return session;
  return profile?.first_name?.trim() || '';
}

export function readProfileSubmission(input: Record<string, string>): { ok: true; value: ProfileInput } | { ok: false; error: ProfileError } {
  const name = cleanLine(input.name || '', 80);
  const town = memberCity(input.town || '');
  const zip = (input.zip || '').trim();
  const school = (input.school_district || '').trim();
  const schoolNote = cleanLine(input.school_note || '', 160);
  const work = cleanLine(input.work_location || '', 160);
  const power = (input.power_company || '').trim();
  if (!validMemberName(name)) return { ok: false, error: 'name' };
  if (!town) return { ok: false, error: 'town' };
  if (!validZip(zip)) return { ok: false, error: 'zip' };
  if (school && !(schoolChoices as readonly string[]).includes(school)) return { ok: false, error: 'school' };
  if ((input.school_note || '').trim().length > 160) return { ok: false, error: 'school' };
  if ((input.work_location || '').trim().length > 160) return { ok: false, error: 'work' };
  if (power && !powerCompanies.some((company) => company.id === power)) return { ok: false, error: 'power' };
  return {
    ok: true,
    value: { name, town, zip, school_district: school, school_note: schoolNote, work_location: work, power_company: power },
  };
}

/** Public credit is first name, last initial, and city. Nothing else. */
export function publicMemberCredit(profile: { name?: string; first_name?: string; last_initial?: string; town: string }) {
  if (profile.name) {
    const parts = splitDisplayName(profile.name);
    return { first_name: parts.first, last_initial: parts.last.replace(/[^A-Za-z]/g, '').charAt(0).toUpperCase(), town: profile.town };
  }
  return { first_name: profile.first_name || '', last_initial: profile.last_initial || '', town: profile.town };
}

export function publicCreditLabel(profile: { name?: string; first_name?: string; last_initial?: string; town: string }) {
  const credit = publicMemberCredit(profile);
  const name = publicName(credit.first_name, credit.last_initial);
  return credit.town ? `${name}, ${credit.town}` : name;
}

export function exposesPrivateFields(record: Record<string, unknown>) {
  return privateKeys.some((key) => key in record && record[key] !== undefined);
}

/** The local page a finished profile points at. A city gets its town page. Countywide gets the news desk. */
export function memberCustomPage(profile: { town: string; zip: string }) {
  const coverage = memberCoverage(profile);
  if (coverage.townHref) {
    return { href: coverage.townHref, label: `Your ${coverage.city} page`, city: coverage.city };
  }
  return { href: coverage.newsHref || '/news', label: 'Bastrop County news', city: coverage.city || 'Countywide' };
}

export function memberCoverage(profile: { town: string; zip: string }) {
  const city = memberCity(profile.town);
  const town = city && city !== 'Countywide' ? townByName(city) : undefined;
  return {
    city,
    zip: validZip(profile.zip) ? profile.zip.trim() : '',
    townHref: town ? `/${town.slug}` : '',
    newsHref: town ? `/${town.slug}` : '/news',
    eventsHref: city && city !== 'Countywide' ? `/events?city=${encodeURIComponent(city)}` : '/events',
  };
}

export function commuteLinks(profile: { town: string; zip: string; work_location: string }) {
  const destination = cleanLine(profile.work_location, 160);
  if (!destination) return null;
  const city = memberCity(profile.town);
  const zip = validZip(profile.zip) ? profile.zip.trim() : '';
  const origin = city && city !== 'Countywide' ? `${city}, TX${zip ? ` ${zip}` : ''}` : zip ? `${zip}` : 'Bastrop County, TX';
  return {
    origin,
    destination,
    trafficHref: '/traffic',
    googleHref: `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}`,
    appleHref: `https://maps.apple.com/?saddr=${encodeURIComponent(origin)}&daddr=${encodeURIComponent(destination)}`,
  };
}

export function powerChoice(id: string) {
  return powerCompanies.find((company) => company.id === id) ?? null;
}

export function schoolChoice(id: string) {
  if (!id || id === schoolNone) return null;
  return schoolDistricts.find((district) => district.id === id) ?? null;
}

export function safeReturnPath(value: string) {
  return value === 'my' ? '/my' : '/my/onboarding';
}

export function profileErrorMessage(code: string | null) {
  if (code === 'name') return 'Add your name.';
  if (code === 'town') return 'Choose a Bastrop County city, or Countywide.';
  if (code === 'zip') return 'Use a 5-digit ZIP code.';
  if (code === 'school') return 'Choose a district from the list, and keep the school note short.';
  if (code === 'power') return 'Choose a power company from the list.';
  if (code === 'work') return 'Keep the work location to a short address, town, or intersection.';
  if (code === 'profile') return 'Those profile fields are not on the server yet.';
  return '';
}
