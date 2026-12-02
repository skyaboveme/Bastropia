import { env } from 'cloudflare:workers';
import { readSecret } from './claimKit';
import type { PushStore } from './push';
import type { SessionKv } from './sessionKv';

type PushEnv = {
  PUSH?: SessionKv;
  VAPID_PRIVATE_KEY?: string;
  PUSH_ADMIN_TOKEN?: string;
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

export function pushAdminToken() {
  return readSecret(pushEnv().PUSH_ADMIN_TOKEN, process.env.PUSH_ADMIN_TOKEN);
}
