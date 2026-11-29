import { directoryTowns } from '../data/taxonomy.ts';

function clean(value: unknown, max = 400) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function httpUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url.toString();
  } catch {
    return '';
  }
}

/** Fields for a restaurant special. The desk reviews the saved record before it can show on /eats. */
export function readSpecial(input: Record<string, string>) {
  const restaurant = clean(input.restaurant, 120);
  const town = clean(input.town, 40);
  const title = clean(input.title, 120);
  const details = clean(input.details, 800);
  const when = clean(input.when, 200);
  const contact = clean(input.contact, 80);
  const phone = clean(input.phone, 30);
  const digits = phone.replace(/\D/g, '');
  const phoneOk = digits.length === 10 || (digits.length === 11 && digits.startsWith('1'));
  if (!phoneOk) return { ok: false as const, error: 'phone' as const };
  const websiteRaw = clean(input.website, 300);
  const website = websiteRaw ? httpUrl(websiteRaw) : '';
  if (websiteRaw && !website) return { ok: false as const, error: 'details' as const };
  const towns = new Set<string>([...directoryTowns, 'Bastrop County']);
  if (!restaurant || !towns.has(town) || !title || details.length < 3 || when.length < 3 || !contact) {
    return { ok: false as const, error: 'details' as const };
  }
  const email = clean(input.email, 160).toLowerCase();
  const fields: Record<string, string> = { restaurant, town, title, details, when, contact, phone };
  if (email) fields.email = email;
  if (website) fields.website = website;
  return { ok: true as const, fields, summary: `${title} at ${restaurant} in ${town}` };
}
