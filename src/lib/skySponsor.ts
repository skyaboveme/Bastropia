import type { SkyExclusiveSponsor } from '../data/skySponsor.ts';

export function skySponsorMode(
  exclusive: SkyExclusiveSponsor | null,
  rotating: { id: string; name: string; href: string; src: string; alt: string }[],
) {
  if (exclusive?.src && exclusive.href) {
    return {
      mode: 'exclusive' as const,
      slides: [{
        id: 'sky-exclusive',
        name: exclusive.name,
        href: exclusive.href,
        src: exclusive.src,
        alt: exclusive.alt || exclusive.name,
        headline: exclusive.headline,
        cta: exclusive.cta,
      }],
    };
  }
  const slides = rotating.filter((item) => item.src && item.href);
  if (slides.length) return { mode: 'rotation' as const, slides };
  return { mode: 'house' as const, slides: [] };
}
