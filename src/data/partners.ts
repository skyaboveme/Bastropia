/**
 * Partner pages.
 *
 * A published partner is a paid page. Its public address is `/{vanity}`
 * (bastropia.com/stringprairie). The older `/{legacySlug}` address redirects there.
 *
 * Add a partner:
 * 1. Put the facts in `src/data/businesses.ts` (phone, address, hours, photos, and
 *    quotes only from the business's own site). Do not invent reviews or prices.
 * 2. Add a row to `partnerRoutes` below with a short `vanity` and that `legacySlug`.
 * 3. Run `npm run build`. The build fails if `vanity` matches an existing page,
 *    a town, or another partner.
 * 4. Optional specials go in `src/data/listingSpecials.ts` under the vanity slug.
 *
 * `draft: true` keeps a page off the directory, the sitemap, and search.
 * /anitas is the demo template. It is not a real listing.
 */

import { businesses, type Business, type BusinessImage } from './businesses.ts';
import { specialsForSlug, type ListingSpecial } from './listingSpecials.ts';

function nameKey(value: string) {
  return value.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export type PartnerSocials = {
  facebook?: string;
  instagram?: string;
  youtube?: string;
};

export type PartnerPageData = {
  draft: boolean;
  vanity: string;
  legacySlug: string;
  name: string;
  category: string;
  town: string;
  summary: string;
  about: string;
  phone: string;
  tel: string;
  email: string;
  website: string;
  address: string;
  mapsUrl: string;
  hours: string;
  accent: string;
  hero?: BusinessImage;
  gallery: BusinessImage[];
  servicesTitle: string;
  services: { title: string; items: string[] }[];
  ownerNote: string;
  ownerImage?: BusinessImage;
  quotes: { quote: string; name: string }[];
  socials: PartnerSocials;
  cta?: { label: string; href: string };
  specials: ListingSpecial[];
  business?: Business;
};

const partnerRoutes: { vanity: string; legacySlug: string }[] = [
  { vanity: 'stringprairie', legacySlug: 'StringPrairieHeatingandAir' },
  { vanity: 'barron', legacySlug: 'BarronHomes' },
  { vanity: 'barefoot', legacySlug: 'BarefootFlowerFarms' },
  { vanity: 'lostpines', legacySlug: 'LostPinesToyota' },
  { vanity: 'rosatex', legacySlug: 'RosaTexLandscaping' },
  { vanity: '602', legacySlug: '602Brewing' },
];

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
}

function socialsOf(business: Business): PartnerSocials {
  const urls = [business.facebook, business.website, ...business.sameAs].filter((url): url is string => Boolean(url));
  const find = (...hosts: string[]) => urls.find((url) => hosts.some((host) => hostOf(url) === host || hostOf(url).endsWith(`.${host}`)));
  return {
    facebook: find('facebook.com', 'fb.com'),
    instagram: find('instagram.com'),
    youtube: find('youtube.com', 'youtu.be'),
  };
}

function fromBusiness(vanity: string, business: Business): PartnerPageData {
  const extra = [...specialsForSlug(vanity).specials, ...specialsForSlug(business.slug).specials];
  const seen = new Set<string>();
  const specials = extra.filter((item) => {
    const key = `${item.title}|${item.description}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return {
    draft: false,
    vanity,
    legacySlug: business.slug,
    name: business.name,
    category: business.category,
    town: business.address.locality,
    summary: business.summary,
    about: business.about,
    phone: business.phone || '',
    tel: business.phoneHref || '',
    email: business.email || '',
    website: business.website,
    address: business.place,
    mapsUrl: business.mapsUrl || '',
    hours: business.hours,
    accent: business.accent,
    hero: business.hero,
    gallery: business.gallery || [],
    servicesTitle: business.servicesTitle || 'Services',
    services: business.services || [],
    ownerNote: '',
    ownerImage: business.portrait,
    quotes: business.quotes || [],
    socials: socialsOf(business),
    cta: business.bookUrl ? { label: business.bookLabel || 'Book', href: business.bookUrl } : undefined,
    specials,
    business,
  };
}

function requireBusiness(legacySlug: string) {
  const business = businesses.find((item) => item.slug === legacySlug);
  if (!business) throw new Error(`Partner legacy slug ${legacySlug} is not in src/data/businesses.ts`);
  return business;
}

/** Live partner pages. Drafts are not included. */
export const publishedPartners: PartnerPageData[] = partnerRoutes.map((route) => fromBusiness(route.vanity, requireBusiness(route.legacySlug)));

/**
 * DEMO TEMPLATE. Not a real listing. Not in the directory or the sitemap.
 * Copy this shape when drafting a partner, then move the finished facts into
 * src/data/businesses.ts and partnerRoutes.
 */
export const demoPartner: PartnerPageData = {
  draft: true,
  vanity: 'anitas',
  legacySlug: '',
  name: 'Demo Partner Template',
  category: 'Restaurant',
  town: 'Bastrop',
  summary: 'Template only. This page is not a published business.',
  about: 'Replace this paragraph with the story from the business’s own site. Do not invent a history.',
  phone: '(512) 555-0100',
  tel: 'tel:+15125550100',
  email: 'hello@example.com',
  website: 'https://example.com',
  address: '100 Main Street, Bastrop, TX 78602',
  mapsUrl: '',
  hours: 'Template hours. Replace with the hours the business publishes.',
  accent: '#9f1239',
  hero: {
    src: '/images/eats/maps/anita-s-mexican-restaurant.webp',
    alt: 'Demo photo for the partner page template. Not a published listing.',
    width: 800,
    height: 600,
  },
  gallery: [
    {
      src: '/images/eats/maps/anita-s-mexican-restaurant.webp',
      alt: 'Demo gallery photo. Not a published listing.',
      width: 800,
      height: 600,
    },
    {
      src: '/images/eats/maps/bassano-italian-restaurant-and-pizzeria.webp',
      alt: 'Second demo gallery photo. Not a published listing.',
      width: 800,
      height: 600,
    },
    {
      src: '/images/eats/maps/casa-chapala-mexican-dining.webp',
      alt: 'Third demo gallery photo. Not a published listing.',
      width: 800,
      height: 600,
    },
  ],
  servicesTitle: 'Menu highlights',
  services: [
    { title: 'Replace this list', items: ['A dish the business actually serves', 'Another item from their menu'] },
  ],
  ownerNote: 'Optional note from the owner, only if they wrote it.',
  quotes: [{ quote: 'Replace this with a quote the business supplied. Do not invent a review.', name: 'Name they gave' }],
  socials: { facebook: 'https://www.facebook.com/', instagram: 'https://www.instagram.com/' },
  cta: { label: 'Get a quote', href: 'https://example.com' },
  specials: [
    {
      title: 'Demo special',
      description: 'Replace with a special the business asked to post.',
      price: '$0',
      validThrough: '2026-12-31',
      image: {
        src: '/images/eats/maps/anita-s-mexican-restaurant.webp',
        alt: 'Demo special photo. Not a published listing.',
      },
    },
  ],
};

const allPartners = [...publishedPartners, demoPartner];

export function partnerByVanity(slug: string | undefined) {
  if (!slug) return undefined;
  const key = slug.toLowerCase();
  return allPartners.find((partner) => partner.vanity.toLowerCase() === key);
}

export function vanityForLegacy(legacySlug: string | undefined) {
  if (!legacySlug) return '';
  const key = legacySlug.toLowerCase();
  const found = publishedPartners.find((partner) => partner.legacySlug.toLowerCase() === key);
  return found ? `/${found.vanity}` : '';
}

export function partnerLinkFor(input: { name?: string; href?: string; partnerSlug?: string }) {
  const slug = (input.partnerSlug || '').trim();
  const fromLegacy = vanityForLegacy(slug);
  if (fromLegacy) return fromLegacy;
  const hrefSlug = (input.href || '').replace(/^\//, '').split('?')[0];
  const fromHref = publishedPartners.find((partner) => partner.legacySlug.toLowerCase() === hrefSlug.toLowerCase() || partner.vanity.toLowerCase() === hrefSlug.toLowerCase());
  if (fromHref) return `/${fromHref.vanity}`;
  const name = nameKey(input.name || '');
  const fromName = name ? publishedPartners.find((partner) => nameKey(partner.name) === name) : undefined;
  return fromName ? `/${fromName.vanity}` : '';
}

export const partnerVanitySlugs = allPartners.map((partner) => partner.vanity);
export const partnerLegacySlugs = publishedPartners.map((partner) => partner.legacySlug);
