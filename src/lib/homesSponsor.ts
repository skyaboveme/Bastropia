import type { BannerMotion } from '../data/homeBanners.ts';
import type { HomesExclusiveSponsor } from '../data/homesSponsor.ts';

export type HomesSponsorSlide = {
  id: string;
  name: string;
  href: string;
  src: string;
  alt: string;
  mobileSrc?: string;
  video?: BannerMotion;
  headline?: string;
  cta?: string;
};

export function homesSponsorMode(
  exclusive: HomesExclusiveSponsor | null,
  rotating: { id: string; name: string; href: string; src: string; alt: string; mobileSrc?: string; video?: BannerMotion }[],
) {
  if (exclusive?.src && exclusive.href) {
    return {
      mode: 'exclusive' as const,
      slides: [
        {
          id: 'homes-exclusive',
          name: exclusive.name,
          href: exclusive.href,
          src: exclusive.src,
          alt: exclusive.alt || exclusive.name,
          headline: exclusive.headline,
          cta: exclusive.cta,
          mobileSrc: undefined,
          video: undefined,
        },
      ] satisfies HomesSponsorSlide[],
    };
  }
  const slides = rotating.filter((item) => item.src && item.href);
  if (slides.length) return { mode: 'rotation' as const, slides };
  return { mode: 'house' as const, slides: [] as HomesSponsorSlide[] };
}
