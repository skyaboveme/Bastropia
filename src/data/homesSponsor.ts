/**
 * Exclusive sponsor for the Homes this week page.
 * Leave this null to rotate the site's active banners.
 * Set one object to give the slot to a single local real estate sponsor.
 */
export type HomesExclusiveSponsor = {
  name: string;
  headline: string;
  cta: string;
  href: string;
  src: string;
  alt: string;
};

export const homesExclusiveSponsor: HomesExclusiveSponsor | null = null;
