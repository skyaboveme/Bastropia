import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MEMORIES_CLOSES_AT,
  MEMORIES_OPENS_AT,
  memoriesAccepting,
  memoriesCsv,
  memoriesPhase,
  memoriesPhotoKey,
  memoriesPhotoKeyOk,
  memoriesPreviewPhase,
  memoriesVisiblePhase,
  parseMemoriesFields,
  sniffMemoriesPhoto,
} from './memoriesContest.ts';

const openFields = {
  name: 'Ada Neighbor',
  email: 'Ada@Example.com',
  city: 'Bastrop',
  year: 'around 1965',
  place: 'Main Street, Bastrop',
  story: 'The soda fountain on a Saturday afternoon.',
  permission: 'yes',
  rules: 'yes',
};

test('the contest window uses America/Chicago open and close times', () => {
  assert.equal(memoriesPhase(new Date('2027-01-04T05:59:59.000Z')), 'soon');
  assert.equal(memoriesPhase(MEMORIES_OPENS_AT), 'open');
  assert.equal(memoriesPhase(new Date('2027-01-18T05:59:59.000Z')), 'open');
  assert.equal(memoriesPhase(new Date(MEMORIES_CLOSES_AT.getTime() + 1)), 'closed');
});

test('preview states work only with the desk key', () => {
  const now = new Date('2026-12-29T12:00:00.000Z');
  assert.equal(memoriesPreviewPhase('open', false), '');
  assert.equal(memoriesVisiblePhase(now, 'open', false), 'soon');
  assert.equal(memoriesVisiblePhase(now, 'open', true), 'open');
  assert.equal(memoriesAccepting(now, 'open', false), false);
  assert.equal(memoriesAccepting(now, 'open', true), true);
  assert.equal(memoriesAccepting(MEMORIES_OPENS_AT, '', false), true);
});

test('required fields, checkboxes, and the honeypot are enforced', () => {
  assert.deepEqual(parseMemoriesFields({ ...openFields, bastro_hp: 'bot' }), { honeypot: true });
  assert.equal(parseMemoriesFields({ ...openFields, email: 'nope' }).ok, false);
  assert.equal(parseMemoriesFields({ ...openFields, permission: '' }).ok, false);
  assert.equal(parseMemoriesFields({ ...openFields, rules: '' }).ok, false);
  const parsed = parseMemoriesFields({ ...openFields, newsletter: 'yes' });
  assert.equal(parsed.honeypot, false);
  if (parsed.honeypot || !parsed.ok) throw new Error('expected a valid entry');
  assert.equal(parsed.fields.email, 'ada@example.com');
  assert.equal(parsed.fields.newsletter, true);
  const skipped = parseMemoriesFields(openFields);
  if (skipped.honeypot || !skipped.ok) throw new Error('expected a valid entry');
  assert.equal(skipped.fields.newsletter, false);
});

test('photo sniffing accepts jpeg png webp and heic and rejects other files', () => {
  assert.equal(sniffMemoriesPhoto(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))?.ext, 'jpg');
  assert.equal(
    sniffMemoriesPhoto(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))?.ext,
    'png',
  );
  const webp = new Uint8Array(12);
  webp.set([0x52, 0x49, 0x46, 0x46], 0);
  webp.set([0x57, 0x45, 0x42, 0x50], 8);
  assert.equal(sniffMemoriesPhoto(webp)?.ext, 'webp');
  const heic = new Uint8Array(12);
  heic.set([0x66, 0x74, 0x79, 0x70], 4);
  heic.set([0x68, 0x65, 0x69, 0x63], 8);
  assert.equal(sniffMemoriesPhoto(heic)?.ext, 'heic');
  assert.equal(sniffMemoriesPhoto(Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0, 0, 0, 0, 0, 0, 0, 0])), null);
});

test('photo keys stay under the private contest prefix', () => {
  assert.equal(memoriesPhotoKey('abc123', 'jpg'), 'contest/memories/abc123.jpg');
  assert.equal(memoriesPhotoKeyOk('contest/memories/abc123.jpg'), true);
  assert.equal(memoriesPhotoKeyOk('shows/classic-movies/angel.mp4'), false);
  assert.equal(memoriesPhotoKeyOk('contest/memories/../secret.jpg'), false);
});

test('csv export quotes commas and points at the desk photo route', () => {
  const csv = memoriesCsv([
    {
      id: 'abc123',
      created_at: '2027-01-05T12:00:00.000Z',
      name: 'Ada, Neighbor',
      email: 'ada@example.com',
      city: 'Bastrop',
      year_approx: '1965',
      place: 'Main Street',
      story: 'A "Saturday" downtown.',
      photo_key: 'contest/memories/abc123.jpg',
      photo_type: 'image/jpeg',
      photo_name: 'scan.jpg',
      photo_bytes: 1200,
      permission: 1,
      rules: 1,
      newsletter: 0,
    },
  ]);
  assert.match(csv, /"Ada, Neighbor"/);
  assert.match(csv, /"A ""Saturday"" downtown\."/);
  assert.match(csv, /\/api\/memories\/photo\/abc123/);
});
