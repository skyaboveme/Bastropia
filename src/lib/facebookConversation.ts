export const BASTROPIA_FACEBOOK = 'https://www.facebook.com/bastropia';

/** A story with no facebookPostUrl still opens the Bastropia page. */
export function facebookConversationHref(url: string | undefined) {
  const value = url?.trim();
  return value || BASTROPIA_FACEBOOK;
}
