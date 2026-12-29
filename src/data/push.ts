/**
 * Fallback public VAPID key for the current Worker.
 * Prefer Worker secrets VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT.
 * Generate a new pair with: node scripts/generate-vapid.mjs
 */
export const vapidPublicKey = "BKKfR2oSaaWspNMowGcD7MQTQ6l_E6rnsVTLWdFDoQ9sUIehMbXIUvANflsIRX1BKsmrx25jV4nuYA-Vt_JFZS4";
export const vapidSubject = 'mailto:howdy@bastropia.com';
export const pushIcon = '/icons/icon-192.png';
