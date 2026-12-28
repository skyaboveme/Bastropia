import categoryFile from '../data/directoryCategoryBanners.json' with { type: 'json' };
import townFile from '../data/directoryTownBanners.json' with { type: 'json' };
import { groupShort } from './directoryGroups.ts';
import { directoryToday } from './directoryAds.ts';

export type DirectoryBannerSponsor = {
  partnerId: string;
  trackId: string;
  name: string;
  line: string;
  tagline: string;
  logo: string;
  phone: string;
  phoneHref: string;
  website: string;
  href: string;
  start?: string;
  end?: string;
};

export type DirectoryBannerSlot = {
  kind: 'sold' | 'open';
  scope: 'category' | 'town';
  placement: string;
  label: string;
  title: string;
  line: string;
  tagline: string;
  logo: string;
  phone: string;
  phoneHref: string;
  website: string;
  href: string;
  trackId: string;
  name: string;
};

const categories = categoryFile as Record<string, DirectoryBannerSponsor | null>;
const towns = townFile as Record<string, DirectoryBannerSponsor | null>;

function slugTown(town: string) {
  return town.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function active(sponsor: DirectoryBannerSponsor | null | undefined, today: string) {
  if (!sponsor?.name || !sponsor.href) return false;
  if (sponsor.start && sponsor.start > today) return false;
  if (sponsor.end && today > sponsor.end) return false;
  return true;
}

function sold(scope: 'category' | 'town', placement: string, sponsor: DirectoryBannerSponsor): DirectoryBannerSlot {
  return {
    kind: 'sold',
    scope,
    placement,
    label: 'Sponsor',
    title: sponsor.name,
    line: sponsor.line || '',
    tagline: sponsor.tagline || '',
    logo: sponsor.logo || '',
    phone: sponsor.phone || '',
    phoneHref: sponsor.phoneHref || '',
    website: sponsor.website || '',
    href: sponsor.href,
    trackId: sponsor.trackId,
    name: sponsor.name,
  };
}

function open(scope: 'category' | 'town', placement: string, place: string): DirectoryBannerSlot {
  return {
    kind: 'open',
    scope,
    placement,
    label: 'Sponsor',
    title: 'Advertise here',
    line: `Your business here: top banner on ${place}, $40/mo`,
    tagline: '',
    logo: '',
    phone: '',
    phoneHref: '',
    website: '',
    href: scope === 'category' ? '/advertise?placement=directory-category#directory' : '/advertise?placement=directory-town#directory',
    trackId: '',
    name: '',
  };
}

export function resolveDirectoryBanner(
  category: string,
  town: string,
  today = directoryToday(),
): DirectoryBannerSlot | null {
  if (category) {
    const placement = `directory-category-${category}`;
    const sponsor = categories[category];
    if (active(sponsor, today) && sponsor) return sold('category', placement, sponsor);
    return open('category', placement, groupShort(category) || category);
  }
  if (town && town !== 'Countywide' && Object.prototype.hasOwnProperty.call(towns, town)) {
    const placement = `directory-town-${slugTown(town)}`;
    const sponsor = towns[town];
    if (active(sponsor, today) && sponsor) return sold('town', placement, sponsor);
    return open('town', placement, town);
  }
  return null;
}
