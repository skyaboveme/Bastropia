export const BASTROPIA_FACEBOOK = 'https://www.facebook.com/bastropia';

/** A story's own post when facebookPostUrl is set. Otherwise the public page. */
export function facebookConversationHref(url: string | undefined) {
  const value = url?.trim();
  return value || BASTROPIA_FACEBOOK;
}

/** Share this page on Facebook. The u parameter is the canonical story URL. */
export function facebookShareHref(pageUrl: string) {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`;
}

/** Invite readers into a story thread, or to the Page when no thread is posted yet. */
export function facebookStoryLink(url: string | undefined) {
  const post = url?.trim();
  if (post) return { href: post, label: 'Join the Facebook thread' };
  return { href: BASTROPIA_FACEBOOK, label: 'Follow us on Facebook' };
}
