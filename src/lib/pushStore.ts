import { env } from 'cloudflare:workers';
import { vapidPublicKey as fallbackPublicKey, vapidSubject as fallbackSubject } from '../data/push';
import { readSecret } from './claimKit';
import type { PushStore } from './push';
import type { SessionKv } from './sessionKv';

type PushEnv = {
  PUSH?: SessionKv;
  VAPID_PRIVATE_KEY?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_SUBJECT?: string;
  PUSH_ADMIN_TOKEN?: string;
  BASTROPIA_DESK_KEY?: string;
};

function pushEnv(): PushEnv {
  try {
    return env as PushEnv;
  } catch {
    return {};
  }
}

export function pushKv(): SessionKv | undefined {
  return pushEnv().PUSH;
}

export function kvPushStore(kv: SessionKv): PushStore {
  return {
    async get(key) {
      const value = await kv.get(key);
      return typeof value === 'string' ? value : null;
    },
    async put(key, value) {
      await kv.put(key, value);
    },
    async delete(key) {
      await kv.delete(key);
    },
    async list(prefix) {
      const names: string[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < 20; page += 1) {
        const listed = await kv.list({ prefix, cursor });
        for (const key of listed.keys) names.push(key.name);
        if (listed.list_complete || !listed.cursor) break;
        cursor = listed.cursor;
      }
      return names;
    },
  };
}

export function pushStoreFromEnv(): PushStore | undefined {
  const kv = pushKv();
  return kv ? kvPushStore(kv) : undefined;
}

export function pushPrivateKey() {
  return readSecret(pushEnv().VAPID_PRIVATE_KEY, process.env.VAPID_PRIVATE_KEY);
}

export function pushPublicKey() {
  return (
    readSecret(pushEnv().VAPID_PUBLIC_KEY, process.env.VAPID_PUBLIC_KEY) ||
    fallbackPublicKey.trim()
  );
}

export function pushSubject() {
  return readSecret(pushEnv().VAPID_SUBJECT, process.env.VAPID_SUBJECT) || fallbackSubject;
}

/** Hide the opt-in when the Worker cannot send. Public key alone is not enough. */
export function pushAlertsReady() {
  return Boolean(pushPublicKey() && pushPrivateKey());
}

export function pushAdminToken() {
  return readSecret(pushEnv().PUSH_ADMIN_TOKEN, process.env.PUSH_ADMIN_TOKEN);
}

export function pushDeskKey() {
  return readSecret(pushEnv().BASTROPIA_DESK_KEY, process.env.BASTROPIA_DESK_KEY);
}
