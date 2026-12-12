import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { randomBytes } from 'node:crypto';
import { slotsFromReservation } from '../../lib/adSchedule';
import { reserveSlots } from '../../lib/adScheduleStore';
import { saveAlertSubscriptions } from '../../lib/alertStore';
import { formspreeSubject, formspreeIntakeTypes, notifyFormspree, notifySpecialIntake } from '../../lib/formspree';
import { buildRecord, saveIntake, tagAlert } from '../../lib/intake';
import { sendOwnerMail } from '../../lib/ownerMail';
import { sessionKv } from '../../lib/sessionKv';
import type { AlertEmailBinding } from '../../lib/stripeWebhook';

export const prerender = false;

function bounce(location: string) {
  return new Response(null, { status: 303, headers: { Location: location } });
}

const origins = new Set(['/', '/advertise', '/upgrade', '/submit', '/alerts', '/directory/submit', '/eats']);

export const POST: APIRoute = async ({ request }) => {
  const length = Number(request.headers.get('content-length') || 0);
  const multipart = (request.headers.get('content-type') || '').includes('multipart/form-data');
  if (length > (multipart ? 4_500_000 : 30_000)) return bounce('/submit?error=form');
  const form = await request.formData();
  const input: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string') input[key] = value;
  }
  const from = origins.has(input.from) ? input.from : '/';
  if (input.bastro_hp || input.company_website) return bounce('/thanks');
  const id = `BAS-${randomBytes(4).toString('hex').toUpperCase()}`;
  const built = buildRecord(input, id);
  if (!built.ok) return bounce(`${from}?error=${built.error}`);
  const photo = form.get('photo');
  if (built.record.type === 'special' && photo && typeof photo !== 'string' && 'arrayBuffer' in photo && photo.size > 0) {
    if (photo.size > 4_000_000 || !/^image\/(jpeg|png|webp)$/.test(photo.type || '')) {
      return bounce(`${from}?error=photo`);
    }
    const kv = sessionKv();
    if (kv) {
      const key = `tip:image:${id}`;
      await kv.put(key, await photo.arrayBuffer());
      built.record.fields.photoKey = key;
      built.record.fields.photoType = photo.type;
    }
  }
  let saved = false;
  try {
    await saveIntake(built.record);
    saved = true;
  } catch {
    saved = false;
  }
  if (built.record.type === 'alert') {
    try {
      if (await saveAlertSubscriptions(built.record.fields)) saved = true;
    } catch {
      /* The file copy can still stand if the key store is down. */
    }
    await tagAlert(built.record.fields);
  } else if (built.record.type === 'special') {
    const binding = (env as { PAYMENT_ALERT_EMAIL?: AlertEmailBinding }).PAYMENT_ALERT_EMAIL;
    await notifySpecialIntake(built.record, { sendMail: sendOwnerMail, binding }).catch(() => false);
  } else if (formspreeIntakeTypes.has(built.record.type)) {
    const emailed = await notifyFormspree({
      email: built.record.fields.email,
      subject: formspreeSubject(built.record.type, built.record.summary),
      fields: {
        type: built.record.type,
        id: built.record.id,
        summary: built.record.summary,
        total: built.record.total ? String(built.record.total) : '',
        ...built.record.fields,
      },
    });
    if (!emailed) return bounce(`${from}?error=save`);
    saved = true;
  }
  if (!saved) return bounce(`${from}?error=save`);
  if (built.record.type === 'ad') {
    const fields = built.record.fields;
    const bookings = slotsFromReservation(
      fields.placement || '',
      fields.start || '',
      Number(fields.count) || 0,
      fields.slots || '',
    );
    await reserveSlots(bookings, built.record.id).catch(() => false);
  }
  if (built.record.type === 'alert') return bounce('/alerts?joined=1');
  return bounce(`/thanks?id=${built.record.id}&kind=${built.record.type}`);
};
