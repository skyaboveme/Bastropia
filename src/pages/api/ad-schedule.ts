import type { APIRoute } from 'astro';
import { loadSchedule } from '../../lib/adScheduleStore';

export const prerender = false;

export const GET: APIRoute = async () => {
  const schedule = await loadSchedule();
  return Response.json(schedule);
};
