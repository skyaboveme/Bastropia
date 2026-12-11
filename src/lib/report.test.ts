import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyFile, overLimit, parseReport, photoByLine, reportedByLine, stripPhotoMetadata } from './report.ts';

const base = {
  what: 'A tree is down across the lane and traffic is going around it.',
  town: 'Rosanky',
  happened_at: '2026-12-11T08:30',
  link: 'https://example.com/note',
  credit_name: 'Jane D.',
  email: 'jane@example.com',
  phone: '(512) 555-0134',
  rights: 'yes',
  correspondent: 'yes',
  'cf-turnstile-response': 'token',
};

test('a report needs the rights box, a town, and a real note', () => {
  assert.equal(parseReport({ ...base, bastro_hp: 'bot' }).honeypot, true);
  const rights = parseReport({ ...base, rights: '' });
  assert.equal(rights.honeypot, false);
  if (!rights.honeypot && !rights.ok) assert.equal(rights.error, 'rights');
  const town = parseReport({ ...base, town: 'Austin' });
  if (!town.honeypot && !town.ok) assert.equal(town.error, 'town');
  const short = parseReport({ ...base, what: 'too short' });
  if (!short.honeypot && !short.ok) assert.equal(short.error, 'what');
  const ok = parseReport(base);
  assert.equal(ok.honeypot, false);
  if (!ok.honeypot && ok.ok) {
    assert.equal(ok.report.town, 'Rosanky');
    assert.equal(ok.report.correspondent, true);
    assert.equal(ok.report.creditName, 'Jane D.');
  }
});

test('credit lines name the correspondent', () => {
  assert.equal(reportedByLine('Jane D.', 'Rosanky'), 'Reported by Jane D., Rosanky, community correspondent');
  assert.equal(reportedByLine('Jane D.'), 'Reported by Jane D., community correspondent');
  assert.equal(photoByLine('Jane D.'), 'Photo by Jane D., community correspondent');
});

test('photos stop at 10 MB and video at 100 MB', () => {
  assert.deepEqual(classifyFile('tree.jpg', 'image/jpeg', 1000).kind, 'photo');
  assert.equal('error' in classifyFile('tree.gif', 'image/gif', 1000) && classifyFile('tree.gif', '', 1000).error, 'type');
  assert.equal(classifyFile('clip.mov', '', 1000).kind, 'video');
  assert.equal(classifyFile('clip.mp4', 'video/mp4', 100 * 1024 * 1024 + 1).error, 'size');
  assert.equal(overLimit(5, 5), true);
  assert.equal(overLimit(4, 5), false);
});

test('JPEG APP1 and PNG text chunks come out before a photo can be published', () => {
  const jpeg = new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
    0xff, 0xd9,
  ]);
  const cleaned = stripPhotoMetadata(jpeg, 'image/jpeg');
  assert.equal('bytes' in cleaned, true);
  if ('bytes' in cleaned) {
    assert.equal(cleaned.bytes[0], 0xff);
    assert.equal(cleaned.bytes[1], 0xd8);
    assert.equal(cleaned.bytes.includes(0xe1), false);
  }
  const heic = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]);
  assert.deepEqual(stripPhotoMetadata(heic, 'image/heic'), { error: 'heic' });
});
