import { publishPush, type PushNote } from './push';
import { pushPrivateKey, pushPublicKey, pushStoreFromEnv, pushSubject } from './pushStore';

/** Send one alert. A repeated id is a no-op, including when nobody is subscribed yet. */
export async function publishStoredPush(note: PushNote) {
  const store = pushStoreFromEnv();
  const vapidPrivateKey = pushPrivateKey();
  if (!store || !vapidPrivateKey) {
    console.warn('push skipped because PUSH or VAPID_PRIVATE_KEY is not set');
    return { ok: false as const, error: 'config' as const };
  }
  return publishPush(note, store, { vapidPrivateKey, vapidPublicKey: pushPublicKey(), vapidSubject: pushSubject() });
}
