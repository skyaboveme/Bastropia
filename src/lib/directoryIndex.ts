import type { DirectoryEntry } from '../data/directory.ts';
import { directoryToday, listingIsFeatured } from './directoryAds.ts';
import { directoryAdvertiser, type DirectoryIndexRow } from './directoryView.ts';
import { directoryTownCenter } from './directoryPlaces.ts';
import { outboundLabel } from './maps.ts';
import { fillDirectoryFields } from './directoryMaps.ts';

function rankOf(entry: { tier?: string; source?: string; r?: number }) {
  if (typeof entry.r === 'number') return entry.r;
  if (entry.tier === 'featured' || entry.tier === 'charter') return 0;
  if (entry.tier === 'spotlight') return 1;
  if (entry.source === 'partner') return 2;
  return 3;
}

function clipLine(value: string, max = 90) {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const word = cut.replace(/\s+\S*$/, '');
  return `${word || cut}…`;
}

export function entryToIndexRow(entry: DirectoryEntry, today = directoryToday()): DirectoryIndexRow {
  const fill = fillDirectoryFields(entry);
  const siteIsFacebook = outboundLabel(entry.website) === 'Facebook';
  const existingSite = (entry.website || '').trim();
  const website = existingSite ? (siteIsFacebook ? '' : existingSite) : fill.website;
  const facebook = entry.facebook || (siteIsFacebook ? existingSite : '');
  const charter = entry.tier === 'charter';
  const featured = listingIsFeatured(entry, today);
  const partner = entry.source === 'partner';
  const advertiser = directoryAdvertiser(entry.id);
  const exact = typeof entry.lat === 'number' && typeof entry.lng === 'number' ? { lat: entry.lat, lng: entry.lng } : null;
  const center = exact || directoryTownCenter(entry.town || '');
  return {
    id: entry.id,
    n: entry.name,
    c: entry.category,
    t: entry.town || '',
    p: fill.place,
    h: entry.href,
    ph: fill.phone,
    pt: fill.phoneHref,
    w: website,
    fb: facebook,
    maps: entry.mapsUrl || '',
    hr: entry.hours || '',
    r: featured ? 0 : rankOf(entry),
    b: charter ? 'Charter Member' : featured ? 'Featured' : entry.tier === 'spotlight' ? 'Spotlight' : '',
    k: partner ? 1 : 0,
    su: partner && entry.summary ? clipLine(entry.summary) : '',
    lg: fill.logo,
    rt: fill.rating ?? undefined,
    rv: fill.reviewCount ?? undefined,
    ru: fill.ratingUrl,
    wh: fill.hoursWeek ? JSON.stringify(fill.hoursWeek) : '',
    pc: fill.photoCredit,
    ov: entry.ownerVerified ? 1 : 0,
    sv: advertiser?.sv.length ? advertiser.sv : undefined,
    kw: advertiser?.kw.length ? advertiser.kw : undefined,
    cc: advertiser?.cc.length ? advertiser.cc : undefined,
    ds: advertiser?.ds || undefined,
    de: advertiser?.de || undefined,
    lat: center?.lat,
    lng: center?.lng,
  };
}
