import assert from 'node:assert/strict';
import test from 'node:test';
import { memoriesFirstName, memoriesGalleryCard, memoriesGalleryCards } from './memoriesGallery.ts';
import type { MemoriesEntry } from './memoriesContest.ts';

const entry: MemoriesEntry & { gallery_approved?: number } = {
  id: 'abc123',
  created_at: '2027-01-05T12:00:00.000Z',
  name: 'Ada Neighbor',
  email: 'ada@example.com',
  city: 'Smithville',
  year_approx: 'around 1965',
  place: 'Main Street',
  story: 'The soda fountain on a Saturday afternoon.',
  photo_key: 'contest/memories/abc123.jpg',
  photo_type: 'image/jpeg',
  photo_name: 'scan.jpg',
  photo_bytes: 1200,
  permission: 1,
  rules: 1,
  newsletter: 0,
  gallery_approved: 1,
};

test('the public gallery card keeps the first name and drops the email', () => {
  assert.equal(memoriesFirstName('Ada Neighbor'), 'Ada');
  const card = memoriesGalleryCard(entry);
  assert.ok(card);
  assert.equal(card?.firstName, 'Ada');
  assert.equal(card?.town, 'Smithville');
  assert.equal(card?.photoPath, '/api/memories/gallery/abc123');
  assert.equal(JSON.stringify(card).includes('ada@example.com'), false);
  assert.equal(JSON.stringify(card).includes('Neighbor'), false);
  assert.equal(JSON.stringify(card).includes('contest/memories'), false);
});

test('unapproved entries never become gallery cards', () => {
  assert.equal(memoriesGalleryCard({ ...entry, gallery_approved: 0 }), null);
  assert.deepEqual(memoriesGalleryCards([{ ...entry, gallery_approved: 0 }, entry]).map((card) => card.id), ['abc123']);
});
