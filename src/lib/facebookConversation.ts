export const BASTROPIA_FACEBOOK = 'https://www.facebook.com/bastropia';

/** Comment on Facebook always opens the public page. facebookPostUrl is stored and ignored. */
export function facebookConversationHref(_url?: string) {
  return BASTROPIA_FACEBOOK;
}
