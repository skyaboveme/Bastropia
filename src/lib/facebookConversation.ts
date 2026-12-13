export const BASTROPIA_FACEBOOK = 'https://www.facebook.com/bastropia';

/** Bastropia's own posts and threads open the public page, not a numeric post URL. */
export function facebookConversationHref(_url?: string) {
  return BASTROPIA_FACEBOOK;
}

/** Share this page on Facebook. The u parameter is the canonical story URL. */
export function facebookShareHref(pageUrl: string) {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`;
}

/** Story follow and thread buttons open the public page. */
export function facebookStoryLink(_url?: string) {
  return { href: BASTROPIA_FACEBOOK, label: 'Follow us on Facebook' };
}
