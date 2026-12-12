import { env } from 'cloudflare:workers';
import type { SqlDb } from './ownerAuth.ts';
import { mergeBookings, seedBookings, type AdBooking } from './adSchedule.ts';

function database() {
  return (env as { DB?: SqlDb }).DB;
}

export async function readStoredBookings(): Promise<AdBooking[]> {
  const db = database();
  if (!db) return [];
  try {
    const rows = await db
      .prepare('SELECT placement, slot FROM ad_bookings WHERE status = ?')
      .bind('booked')
      .all<{ placement: string; slot: string }>();
    return (rows.results ?? []).map((row) => ({ placement: row.placement, slot: row.slot }));
  } catch {
    return [];
  }
}

export async function loadSchedule(from = new Date()) {
  const seed = seedBookings(from);
  const stored = await readStoredBookings();
  return { bookings: mergeBookings(seed, stored), seeded: seed.length, stored: stored.length };
}

export async function reserveSlots(bookings: AdBooking[], source: string) {
  const db = database();
  if (!db || !bookings.length) return false;
  const created = new Date().toISOString();
  try {
    for (const item of bookings) {
      await db
        .prepare(
          'INSERT INTO ad_bookings (placement, slot, status, source, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(placement, slot) DO NOTHING',
        )
        .bind(item.placement, item.slot, 'booked', source, created)
        .run();
    }
    return true;
  } catch {
    return false;
  }
}
