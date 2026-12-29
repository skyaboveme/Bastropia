import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { handleSend, handleSubscribe, handleUnsubscribe, parsePushNote, parseSubscription, publishPush, type PushStore } from './push.ts';

function memoryStore(): PushStore & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    async get(key) {
      return values.get(key) ?? null;
    },
    async put(key, value) {
      values.set(key, value);
    },
    async delete(key) {
      values.delete(key);
    },
    async list(prefix) {
      return [...values.keys()].filter((key) => key.startsWith(prefix));
    },
  };
}

function b64url(bytes: Uint8Array) {
  return Buffer.from(bytes).toString('base64url');
}

async function hkdf(salt: BufferSource, ikm: BufferSource, info: Uint8Array, length: number) {
  const key = await crypto.subtle.importKey('raw', salt, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const prk = await crypto.subtle.sign('HMAC', key, ikm);
  const expandKey = await crypto.subtle.importKey('raw', prk, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const blocks: Uint8Array[] = [];
  let previous = new Uint8Array();
  for (let index = 0; index < Math.ceil(length / 32); index += 1) {
    const input = new Uint8Array(previous.length + info.length + 1);
    input.set(previous, 0);
    input.set(info, previous.length);
    input[input.length - 1] = index + 1;
    previous = new Uint8Array(await crypto.subtle.sign('HMAC', expandKey, input));
    blocks.push(previous);
  }
  const joined = new Uint8Array(blocks.reduce((sum, block) => sum + block.length, 0));
  let offset = 0;
  for (const block of blocks) {
    joined.set(block, offset);
    offset += block.length;
  }
  return joined.slice(0, length);
}

async function decryptPush(body: Uint8Array, clientPrivateKey: CryptoKey, auth: Uint8Array, clientPublic: Uint8Array) {
  const salt = body.slice(0, 16);
  const idLen = body[20];
  const serverPublic = body.slice(21, 21 + idLen);
  const ciphertext = body.slice(21 + idLen);
  const serverKey = await crypto.subtle.importKey('raw', serverPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: serverKey }, clientPrivateKey, 256);
  const keyInfo = new Uint8Array(encoder('WebPush: info\0').length + clientPublic.length + serverPublic.length);
  keyInfo.set(encoder('WebPush: info\0'), 0);
  keyInfo.set(clientPublic, encoder('WebPush: info\0').length);
  keyInfo.set(serverPublic, encoder('WebPush: info\0').length + clientPublic.length);
  const ikm = await hkdf(auth, shared, keyInfo, 32);
  const cekBytes = await hkdf(salt, ikm, encoder('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, encoder('Content-Encoding: nonce\0'), 12);
  const cek = await crypto.subtle.importKey('raw', cekBytes, { name: 'AES-GCM' }, false, ['decrypt']);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, cek, ciphertext));
  const end = plain.indexOf(2);
  return new TextDecoder().decode(end >= 0 ? plain.slice(0, end) : plain);
}

function encoder(value: string) {
  return new TextEncoder().encode(value);
}

async function vapidPair() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  return { privateKey: jwk.d || '', publicKey: b64url(raw) };
}

test('a subscription must be an https endpoint with the right key sizes', () => {
  assert.equal(parseSubscription({ endpoint: 'http://example.com', keys: { p256dh: 'aa', auth: 'bb' } }), null);
  assert.equal(parsePushNote({ id: 'news:ok', title: 'Hello', body: 'There', url: 'https://example.com/phish' }), null);
  assert.deepEqual(parsePushNote({ id: 'news:ok', title: ' Hello ', body: 'There', url: 'https://bastropia.com/news/ok?x=1' }), {
    id: 'news:ok',
    title: 'Hello',
    body: 'There',
    url: '/news/ok?x=1',
    topic: 'breaking',
  });
  assert.equal(parsePushNote({ title: 'Morning', body: 'Daily is up.', url: '/tv', topic: 'morning' })?.topic, 'morning');
});

test('subscribe stores the endpoint, unsubscribe removes it, and send requires the bearer token', async () => {
  const client = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', client.publicKey));
  const subscription = {
    endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/example',
    expirationTime: null,
    keys: { p256dh: b64url(raw), auth: b64url(crypto.getRandomValues(new Uint8Array(16))) },
  };
  const store = memoryStore();
  const saved = await handleSubscribe(new Request('https://bastropia.com/api/push/subscribe', { method: 'POST', body: JSON.stringify(subscription) }), store);
  assert.equal(saved.status, 200);
  assert.equal(store.values.size, 1);
  const denied = await handleSend(
    new Request('https://bastropia.com/api/push/send', { method: 'POST', body: JSON.stringify({ id: 'news:one', title: 'One', body: 'Body', url: '/news/one' }) }),
    store,
    'secret-token',
    'private',
  );
  assert.equal(denied.status, 401);
  const removed = await handleUnsubscribe(new Request('https://bastropia.com/api/push/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint: subscription.endpoint }) }), store);
  assert.equal(removed.status, 200);
  assert.equal(store.values.size, 0);
});

test('a send encrypts aes128gcm, drops a gone subscription, and does not send the same id twice', async () => {
  const vapid = await vapidPair();
  const client = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const clientPublic = new Uint8Array(await crypto.subtle.exportKey('raw', client.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const received: { path: string; status: number; encoding: string; authorization: string; body: Buffer }[] = [];
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => {
      const url = new URL(request.url || '/', 'https://push.test');
      const status = url.pathname.endsWith('/gone') ? 410 : 201;
      received.push({
        path: url.pathname,
        status,
        encoding: request.headers['content-encoding'] || '',
        authorization: request.headers.authorization || '',
        body: Buffer.concat(chunks),
      });
      response.writeHead(status);
      response.end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const live = `https://127.0.0.1:${port}/push`;
  const gone = `https://127.0.0.1:${port}/gone`;
  const store = memoryStore();
  await handleSubscribe(jsonRequest({ endpoint: live, expirationTime: null, keys: { p256dh: b64url(clientPublic), auth: b64url(auth) } }), store);
  await handleSubscribe(jsonRequest({ endpoint: gone, expirationTime: null, keys: { p256dh: b64url(clientPublic), auth: b64url(auth) } }), store);
  const fetchImpl: typeof fetch = (input, init) => {
    const href = String(input).replace('https://127.0.0.1', 'http://127.0.0.1');
    return fetch(href, init);
  };
  const note = { id: 'news:county', title: 'County desk', body: 'The morning story is up.', url: '/news/county' };
  const first = await publishPush(note, store, { vapidPrivateKey: vapid.privateKey, vapidPublicKey: vapid.publicKey, fetchImpl });
  assert.equal(first.ok && !first.duplicate && first.sent, 1);
  assert.equal(first.ok && !first.duplicate && first.removed, 1);
  const liveHit = received.find((item) => item.status === 201);
  assert.ok(liveHit);
  assert.equal(liveHit.encoding, 'aes128gcm');
  assert.match(liveHit.authorization, /^vapid t=/);
  const plain = await decryptPush(new Uint8Array(liveHit.body), client.privateKey, auth, clientPublic);
  assert.deepEqual(JSON.parse(plain), { title: 'County desk', body: 'The morning story is up.', url: '/news/county' });
  received.length = 0;
  const second = await publishPush(note, store, { vapidPrivateKey: vapid.privateKey, vapidPublicKey: vapid.publicKey, fetchImpl });
  assert.deepEqual(second, { ok: true, duplicate: true });
  assert.equal(received.length, 0);
  server.close();
});

function jsonRequest(body: unknown) {
  return new Request('https://bastropia.com/api/push/subscribe', { method: 'POST', body: JSON.stringify(body) });
}
