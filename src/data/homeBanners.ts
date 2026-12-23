export type BannerVideo = {
  mp4: string;
  webm: string;
  poster: string;
};

export type BannerMotion = {
  desktop: BannerVideo;
  mobile: BannerVideo;
};

export type HomeBanner = {
  id: string;
  name: string;
  src: string;
  /** Square image used on phones. Wide src stays 1200×500. */
  mobileSrc?: string;
  alt: string;
  href: string;
  /** Silent 7-second loop. Desktop is 1200×500. Mobile is 720×720. */
  video?: BannerMotion;
  /** Inclusive last day to show this banner, YYYY-MM-DD in America/Chicago. */
  endDate?: string;
};

export function bannerVideoAttrs(video?: BannerMotion) {
  if (!video) return {};
  return {
    'data-desktop-mp4': video.desktop.mp4,
    'data-desktop-webm': video.desktop.webm,
    'data-desktop-poster': video.desktop.poster,
    'data-mobile-mp4': video.mobile.mp4,
    'data-mobile-webm': video.mobile.webm,
    'data-mobile-poster': video.mobile.poster,
  };
}

function motion(id: string): BannerMotion {
  return {
    desktop: {
      mp4: `/videos/banners/${id}-desktop.mp4`,
      webm: `/videos/banners/${id}-desktop.webm`,
      poster: `/videos/banners/${id}-desktop-poster.jpg`,
    },
    mobile: {
      mp4: `/videos/banners/${id}-mobile.mp4`,
      webm: `/videos/banners/${id}-mobile.webm`,
      poster: `/videos/banners/${id}-mobile-poster.jpg`,
    },
  };
}

/**
 * Sitewide rotating banners. Wide src is 1200×500. mobileSrc is an optional square still.
 * video is the silent looping cut: desktop 1200×500 and phone 720×720.
 * Add one object per advertiser. The spot rotates when there is more than one.
 * A banner past endDate is left off at request time. An empty list shows the house invitation.
 */
export const homeBanners: HomeBanner[] = [
  {
    id: 'barron-homes',
    name: 'Barron Homes',
    src: '/images/banners/barron-homes.jpg',
    alt: 'Barron Homes. Your land. Your design. Your home. Custom homes in Bastrop County. Call or text (512) 750-7625.',
    href: 'https://barronhomesinc.com/',
    video: motion('barron-homes'),
  },
  {
    id: 'barefoot-flower-farms',
    name: 'Barefoot Flower Farms',
    src: '/images/banners/barefoot-flower-farms.png',
    alt: 'Barefoot Flower Farms. Fresh blooms, straight from our fields. Grown in Bastrop County.',
    href: 'https://barefootflowerfarms.com/',
    video: motion('barefoot-flower-farms'),
  },
  {
    id: 'string-prairie-heating',
    name: 'String Prairie Heating & Air',
    src: '/images/banners/string-prairie-heating.jpg',
    alt: 'String Prairie Heating & Air. Cool air. Warm homes. Family-owned AC and heating for Bastrop County. Call (512) 924-9744.',
    href: 'https://stringprairieheatingandair.com/',
    video: motion('string-prairie-heating'),
  },
  {
    id: 'rosatex-landscaping',
    name: 'RosaTex Landscaping',
    src: '/images/banners/rosatex-landscaping.jpg',
    alt: 'RosaTex Landscaping. Keep your property looking its best. Lawn mowing, tree trimming, junk removal, and mushroom compost. Call or text (512) 798-2569.',
    href: 'https://rosatexlandscaping.com/',
    video: motion('rosatex-landscaping'),
  },
  {
    id: 'rosanky-baptist-church',
    name: 'Rosanky Baptist Church',
    src: '/images/banners/rosanky-baptist-church.jpg',
    mobileSrc: '/images/banners/rosanky-baptist-church-square.jpg',
    alt: 'Rosanky Baptist Church. A place for faith, family, and community in Bastrop County. Bible study 9:00 AM, worship 10:00 AM every Sunday. 2160 FM 535, Rosanky. Call (512) 360-3968.',
    href: 'https://www.rosankybc.org/',
    video: motion('rosanky-baptist-church'),
  },
  {
    id: 'highline',
    name: 'Highline',
    src: '/images/banners/highline.jpg',
    alt: 'Highline. Now serving Bastrop County. Rural internet. City-speed fiber. Fast, reliable fiber for rural homes. Check availability at highlinefast.com.',
    href: 'https://refer.highlinefast.com/stevegibson2',
    video: motion('highline'),
  },
  {
    id: 'featured-3-months',
    name: 'Bastropia Featured Listing — 3 Months Free',
    src: '/images/banners/featured-3-months.jpg',
    alt: 'Limited-time offer. Get featured free for 3 months. Claim your Bastropia listing and join the newsletter. Normally $19.95/mo — $0 for 90 days. No charge unless you choose to continue.',
    href: '/featured-special',
    video: motion('featured-3-months'),
  },
  {
    id: 'mr-brew-coffee',
    name: 'Mr. Brew Coffee',
    src: '/images/banners/mr-brew-coffee.jpg',
    mobileSrc: '/images/banners/mr-brew-coffee-square.jpg',
    alt: 'Mr. Brew Coffee. Drive-thru coffee, matcha, and breakfast tacos at 49 Loop 150 W in Bastrop. Open daily 6 AM to 7 PM. Call (512) 412-6081.',
    href: 'https://mrbrewcoffee.com/bastrop',
    video: motion('mr-brew-coffee'),
  },
  {
    id: 'bastrop-mobile',
    name: 'Bastrop Mobile',
    src: '/images/banners/bastrop-mobile.jpg',
    mobileSrc: '/images/banners/bastrop-mobile-square.jpg',
    alt: 'Bastrop Mobile. 24/7 mobile repair for cars, trucks, farm equipment, and roadside service in Bastrop. Call (737) 233-9641.',
    href: 'https://bastropmobile.com/',
    video: motion('bastrop-mobile'),
  },
];
