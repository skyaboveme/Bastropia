import type { APIRoute } from 'astro';
import { loadSchedule, reserveSlots } from '../../lib/adScheduleStore';
import { slotsFromReservation } from '../../lib/adSchedule';

export const prerender = false;

export const GET: APIRoute = async () => {
  const schedule = await loadSchedule();
  return Response.json(schedule);
};

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return Response.json({ ok: false }, { status: 400 });
  const record = body as { placement?: string; start?: string; count?: number; slots?: string; source?: string };
  const placement = String(record.placement || '');
  const bookings = slotsFromReservation(placement, String(record.start || ''), Number(record.count) || 0, String(record.slots || ''));
  if (!bookings.length) return Response.json({ ok: false }, { status: 400 });
  const saved = await reserveSlots(bookings, String(record.source || 'manual'));
  return Response.json({ ok: saved, bookings });
};
