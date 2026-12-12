import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  commuteLinks,
  exposesPrivateFields,
  memberCoverage,
  memberCustomPage,
  onboardingComplete,
  powerChoice,
  publicMemberCredit,
  readProfileSubmission,
  schoolChoice,
  shouldOnboard,
  profileNamePrefill,
  validZip,
} from './memberProfile.ts';

const ready = { name: 'Jane Doe', town: 'Bastrop', zip: '78602', fieldsReady: true };

test('a ZIP is five digits and nothing else', () => {
  assert.equal(validZip('78602'), true);
  assert.equal(validZip('7860'), false);
  assert.equal(validZip('786021'), false);
  assert.equal(validZip('78602-1234'), false);
  assert.equal(validZip('abcde'), false);
});

test('onboarding is complete only when name, a county city, and ZIP are saved', () => {
  assert.equal(onboardingComplete(ready), true);
  assert.equal(onboardingComplete({ ...ready, town: 'Countywide' }), true);
  assert.equal(onboardingComplete({ ...ready, town: 'Austin' }), false);
  assert.equal(onboardingComplete({ ...ready, zip: '' }), false);
  assert.equal(onboardingComplete({ ...ready, name: '' }), false);
  assert.equal(onboardingComplete(null), false);

  const both = readProfileSubmission({
    name: 'Jane Doe',
    town: 'Elgin',
    zip: '78621',
    school_district: 'Elgin ISD',
    school_note: 'Elgin Elementary',
    work_location: 'SH 71 and Main Street, Bastrop',
    power_company: 'Bluebonnet Electric Cooperative',
  });
  assert.equal(both.ok, true);
  const mentionOnly = readProfileSubmission({ name: 'Jane Doe', town: 'Smithville', zip: '78957', school_district: '', school_note: '', work_location: '', power_company: '' });
  assert.equal(mentionOnly.ok, true);
  if (mentionOnly.ok) assert.equal(onboardingComplete(mentionOnly.value), true);

  assert.equal(readProfileSubmission({ name: 'Jane', town: 'Bastrop', zip: '12', school_district: '', school_note: '', work_location: '', power_company: '' }).ok, false);
  assert.equal(readProfileSubmission({ name: 'Jane', town: 'Bastrop', zip: '78602', school_district: 'Austin ISD', school_note: '', work_location: '', power_company: '' }).ok, false);
});

test('the gate waits for required fields and stays off when the columns are missing', () => {
  assert.equal(shouldOnboard({ ...ready, zip: '', fieldsReady: true }), true);
  assert.equal(shouldOnboard(ready), false);
  assert.equal(shouldOnboard({ ...ready, zip: '', fieldsReady: false }), false);
  assert.equal(shouldOnboard(null), true);
});

test('the name field prefers a saved name, then the Google or account name', () => {
  assert.equal(profileNamePrefill({ display_name: 'Jane Q. Doe', first_name: 'Jane' }, 'Jane Doe'), 'Jane Q. Doe');
  assert.equal(profileNamePrefill({ display_name: '', first_name: 'Jane' }, 'Jane Doe'), 'Jane Doe');
  assert.equal(profileNamePrefill(null, ''), '');
});

test('public credit is first name, last initial, and city, with the private fields left out', () => {
  const credit = publicMemberCredit({ name: 'Ann Marie Smith', town: 'Elgin' });
  assert.deepEqual(credit, { first_name: 'Ann Marie', last_initial: 'S', town: 'Elgin' });
  assert.equal(exposesPrivateFields(credit), false);
  const stored = {
    ...credit,
    display_name: 'Ann Marie Smith',
    zip: '78621',
    school_district: 'Elgin ISD',
    school_note: 'Elementary',
    work_location: 'Downtown Bastrop',
    power_company: 'Oncor',
  };
  assert.equal(exposesPrivateFields(stored), true);
  const projected = publicMemberCredit(stored);
  assert.deepEqual(Object.keys(projected).sort(), ['first_name', 'last_initial', 'town']);
  assert.equal(exposesPrivateFields(projected), false);
});

test('review and desk queries do not select private profile columns, and deletion removes the profile row', () => {
  const source = readFileSync(new URL('./memberStore.ts', import.meta.url), 'utf8');
  const publicBlock = source.slice(source.indexOf('export async function publicReviews'), source.indexOf('export async function saveReview'));
  const pendingBlock = source.slice(source.indexOf('export async function pendingReviews'), source.indexOf('export async function setReviewStatus'));
  const columns = ['zip', 'school_district', 'school_note', 'work_location', 'power_company', 'display_name'];
  for (const column of columns) {
    assert.equal(publicBlock.includes(column), false, `public reviews mention ${column}`);
    assert.equal(pendingBlock.includes(column), false, `pending reviews mention ${column}`);
  }
  const deletion = source.slice(source.indexOf('export async function deleteMember'), source.indexOf('export async function deleteMember') + 900);
  assert.match(deletion, /DELETE FROM member_profiles WHERE user_id = \?/);
});

test('city coverage, school, power, and commute links use the saved private fields only on the member view', () => {
  const bastrop = memberCoverage({ town: 'Bastrop', zip: '78602' });
  assert.equal(bastrop.townHref, '/bastrop');
  assert.equal(bastrop.newsHref, '/bastrop');
  assert.equal(bastrop.eventsHref, '/events?city=Bastrop');
  const county = memberCoverage({ town: 'Countywide', zip: '78602' });
  assert.equal(county.townHref, '');
  assert.equal(county.newsHref, '/news');
  assert.equal(county.eventsHref, '/events');

  assert.equal(schoolChoice('Elgin ISD')?.href, 'https://www.elginisd.net/');
  assert.equal(schoolChoice('None / not applicable'), null);
  assert.equal(powerChoice('Bluebonnet Electric Cooperative')?.href, 'https://www.bluebonnet.coop/outages');
  assert.equal(powerChoice('Bluebonnet Electric Cooperative')?.live, true);
  assert.equal(powerChoice('Other')?.href, '');

  const trip = commuteLinks({ town: 'Elgin', zip: '78621', work_location: 'SH 71 and Main Street, Bastrop' });
  assert.equal(trip?.trafficHref, '/traffic');
  assert.match(trip?.googleHref || '', /origin=Elgin%2C%20TX%2078621/);
  assert.match(trip?.googleHref || '', /destination=SH%2071%20and%20Main%20Street%2C%20Bastrop/);
  assert.match(trip?.appleHref || '', /saddr=Elgin/);
  assert.equal(commuteLinks({ town: 'Elgin', zip: '78621', work_location: '   ' }), null);
});

test('a finished member page leads with the custom page and keeps details above delete', () => {
  const page = readFileSync(new URL('../pages/my.astro', import.meta.url), 'utf8');
  const tips = page.indexOf('>Tips and suggestions<');
  const reviews = page.indexOf('>Reviews<');
  const submissions = page.indexOf('>Submissions<');
  const details = page.lastIndexOf('id="your-details"');
  const remove = page.indexOf('>Delete this account<');
  assert.ok(tips < reviews && reviews < submissions && submissions < details && details < remove);
  assert.match(page, /memberCustomPage/);
  assert.match(page, /Edit your details/);
  assert.doesNotMatch(page, /preview=layout|Steve Example/);
  assert.match(page, /class="delete-confirm"/);
  assert.match(page, /class="delete-account"/);
});

test('a finished city profile points at that town page, and Countywide points at the news desk', () => {
  assert.deepEqual(memberCustomPage({ town: 'Bastrop', zip: '78602' }), {
    href: '/bastrop',
    label: 'Your Bastrop page',
    city: 'Bastrop',
  });
  assert.deepEqual(memberCustomPage({ town: 'Countywide', zip: '78602' }), {
    href: '/news',
    label: 'Bastrop County news',
    city: 'Countywide',
  });
});
