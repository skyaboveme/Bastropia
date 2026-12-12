/**
 * Exclusive sponsor for every Small Towns of Bastrop County guide.
 * Leave this null to rotate the site's active banners.
 * Set one object to replace that rotation on all ten guides and the topic page.
 */
export type SmallTownsExclusiveSponsor = {
  name: string;
  headline: string;
  cta: string;
  href: string;
  src: string;
  alt: string;
};

export const smallTownsExclusiveSponsor: SmallTownsExclusiveSponsor | null = null;
