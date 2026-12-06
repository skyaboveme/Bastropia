export const BASTROPIA_FACEBOOK = 'https://www.facebook.com/bastropia';

/** A story's own post when facebookPostUrl is set. Otherwise the public page. */
export function facebookConversationHref(url: string | undefined) {
  const value = url?.trim();
  return value || BASTROPIA_FACEBOOK;
}
