/**
 * Outlet marks for the /news list. A story with its own photo keeps that photo.
 * A story with no photo and an outside source shows that outlet's logo, or a
 * text badge when no logo file could be saved. Bastropia's own pages are not a source.
 */

export type SourceBrand = {
  name: string;
  logo?: string;
  /** The artwork is light, so the card plate is dark. */
  light?: boolean;
  labels: string[];
  hosts: string[];
};

export const sourceBrands: SourceBrand[] = [
  { name: 'Community Impact', logo: '/images/sources/community-impact.png', labels: ['community impact'], hosts: ['communityimpact.com'] },
  { name: 'KXAN', logo: '/images/sources/kxan.jpg', labels: ['kxan'], hosts: ['kxan.com'] },
  { name: 'Elgin Courier', logo: '/images/sources/elgin-courier.jpg', labels: ['elgin courier'], hosts: ['elgincourier.com'] },
  { name: 'FOX 7 Austin', logo: '/images/sources/fox7.svg', light: true, labels: ['fox 7 austin'], hosts: ['fox7austin.com'] },
  { name: 'Bastrop EDC', logo: '/images/sources/bastrop-edc.svg', labels: ['bastrop edc'], hosts: ['bastropedc.org'] },
  { name: 'Austin American-Statesman', labels: ['austin american-statesman'], hosts: ['statesman.com'] },
  { name: 'KBTX', logo: '/images/sources/kbtx.png', labels: ['kbtx'], hosts: ['kbtx.com'] },
  { name: 'MaxPreps', logo: '/images/sources/maxpreps.webp', labels: ['maxpreps'], hosts: ['maxpreps.com'] },
  { name: 'Texas Department of Licensing and Regulation', logo: '/images/sources/tdlr.svg', labels: ['texas department of licensing and regulation'], hosts: ['tdlr.texas.gov'] },
  { name: 'Bastrop County Calendar', logo: '/images/sources/county-calendar.png', labels: ['bastrop county calendar', 'public community listing'], hosts: ['bastropcountycalendar.com'] },
  { name: 'Bastrop County Cares', logo: '/images/sources/bastrop-cares.svg', labels: ['bastrop county cares'], hosts: ['bastropcares.org'] },
  { name: 'Bastrop County', logo: '/images/sources/bastrop-county.png', labels: ['bastrop county'], hosts: ['bastropcounty.gov', 'bastropco.civicweb.net'] },
  { name: 'Bastrop ISD', labels: ['bastrop isd'], hosts: ['bisdtx.org'] },
  { name: 'Bastrop Regional Chamber of Commerce', logo: '/images/sources/chamber.png', labels: ['bastrop regional chamber of commerce'], hosts: ['bastropchamber.com'] },
  { name: 'City of Bastrop', logo: '/images/sources/city-bastrop.png', labels: ['city of bastrop'], hosts: ['cityofbastrop.org'] },
  { name: 'City of Elgin', logo: '/images/sources/city-elgin.png', labels: ['city of elgin'], hosts: ['elgintexas.gov', 'elgintx.portal.civicclerk.com', 'elgintx.api.civicclerk.com'] },
  { name: 'Discover Bastrop', labels: ['discover bastrop'], hosts: ['discoverbastroptx.org'] },
  { name: 'Explore Bastrop County', logo: '/images/sources/explore.png', labels: ['explore bastrop county'], hosts: ['explorebastropcounty.com'] },
  { name: 'KEYE', logo: '/images/sources/keye.svg', light: true, labels: ['keye'], hosts: ['cbsaustin.com'] },
  { name: 'KVUE', logo: '/images/sources/kvue.png', light: true, labels: ['kvue'], hosts: ['kvue.com'] },
  { name: 'National Weather Service', logo: '/images/sources/nws.png', labels: ['national weather service'], hosts: ['weather.gov'] },
  { name: 'MySA', logo: '/images/sources/mysa.png', labels: ['mysa'], hosts: ['mysanantonio.com'] },
  { name: 'Texas and Southwestern Cattle Raisers Association', logo: '/images/sources/tscra.webp', labels: ['texas and southwestern cattle raisers association'], hosts: ['tscra.org'] },
  { name: 'The Texas Dispatch', logo: '/images/sources/texas-dispatch.jpg', labels: ['texas dispatch'], hosts: ['thetexasdispatch.com'] },
  { name: 'The Texas Tribune', logo: '/images/sources/texas-tribune.png', labels: ['texas tribune'], hosts: ['texastribune.org'] },
  { name: 'Warn Central Texas', labels: ['warn central texas'], hosts: ['warncentraltexas.org'] },
];

export type SourceMark = { name: string; logo?: string; light?: boolean };

function norm(value: string) {
  return value
    .toLowerCase()
    .replace(/^the\s+/, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function hostOf(href?: string) {
  if (!href) return '';
  try {
    return new URL(href).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

function markOf(brand: SourceBrand): SourceMark {
  return { name: brand.name, ...(brand.logo ? { logo: brand.logo } : {}), ...(brand.light ? { light: true } : {}) };
}

/** The outside outlet for a headline, or null when the story is Bastropia's own. */
export function sourceMark(input: { label?: string; href?: string }): SourceMark | null {
  const host = hostOf(input.href);
  if (host === 'bastropia.com' || host.endsWith('.bastropia.com')) return null;
  const label = norm(input.label || '');
  if (!label && !host) return null;
  const ranked = [...sourceBrands].sort((a, b) => Math.max(...b.labels.map((item) => item.length)) - Math.max(...a.labels.map((item) => item.length)));
  for (const brand of ranked) {
    if (label && brand.labels.some((item) => label === item)) return markOf(brand);
  }
  for (const brand of ranked) {
    if (label && brand.labels.some((item) => label.startsWith(`${item} `))) return markOf(brand);
  }
  for (const brand of sourceBrands) {
    if (host && brand.hosts.some((item) => host === item || host.endsWith(`.${item}`))) return markOf(brand);
  }
  if (input.label?.trim()) return { name: input.label.trim() };
  return null;
}
