#!/usr/bin/env node
/**
 * Generate a Web Push VAPID key pair for the bastropia Worker.
 * Prints names only to the terminal. Store the values as Worker secrets:
 *
 *   npx wrangler secret put VAPID_PUBLIC_KEY
 *   npx wrangler secret put VAPID_PRIVATE_KEY
 *   npx wrangler secret put VAPID_SUBJECT
 *
 * VAPID_SUBJECT is usually mailto:howdy@bastropia.com
 */
import { webcrypto } from 'node:crypto';

function b64url(bytes) {
  return Buffer.from(bytes).toString('base64url');
}

const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
const publicKey = b64url(await webcrypto.subtle.exportKey('raw', pair.publicKey));
const jwk = await webcrypto.subtle.exportKey('jwk', pair.privateKey);

console.log('Set these as Cloudflare Worker secrets on bastropia. Do not commit them.');
console.log('');
console.log(`VAPID_PUBLIC_KEY=${publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${jwk.d}`);
console.log('VAPID_SUBJECT=mailto:howdy@bastropia.com');
console.log('');
console.log('npx wrangler secret put VAPID_PUBLIC_KEY');
console.log('npx wrangler secret put VAPID_PRIVATE_KEY');
console.log('npx wrangler secret put VAPID_SUBJECT');
