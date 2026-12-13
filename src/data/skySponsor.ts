/**
 * Exclusive sponsor for the Bastrop Night Sky page.
 * Leave this null to rotate the site's active banners.
 * Set one object to give the slot to a single sponsor.
 */
export type SkyExclusiveSponsor = {
  name: string;
  headline: string;
  cta: string;
  href: string;
  src: string;
  alt: string;
};

export const skyExclusiveSponsor: SkyExclusiveSponsor | null = null;
