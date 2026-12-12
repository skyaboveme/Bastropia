import type { SmallTownsExclusiveSponsor } from '../data/smallTownsSponsor.ts';

export type SeriesSlide = {
  id: string;
  name: string;
  href: string;
  src: string;
  alt: string;
  headline?: string;
  cta?: string;
};

export function seriesSponsorMode(
  exclusive: SmallTownsExclusiveSponsor | null,
  rotating: { id: string; name: string; href: string; src: string; alt: string }[],
) {
  if (exclusive?.src && exclusive.href) {
    return {
      mode: 'exclusive' as const,
      slides: [
        {
          id: 'small-towns-exclusive',
          name: exclusive.name,
          href: exclusive.href,
          src: exclusive.src,
          alt: exclusive.alt || exclusive.name,
          headline: exclusive.headline,
          cta: exclusive.cta,
        },
      ] satisfies SeriesSlide[],
    };
  }
  const slides = rotating.filter((item) => item.src && item.href);
  if (slides.length) return { mode: 'rotation' as const, slides };
  return { mode: 'house' as const, slides: [] as SeriesSlide[] };
}
