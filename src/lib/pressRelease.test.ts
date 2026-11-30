import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deliverPressRelease,
  parsePressRelease,
  pressFrom,
  pressInbox,
  pressReleaseMail,
  releaseMax,
  type PressEmailMessage,
  type PressRelease,
} from './pressRelease.ts';

const releaseBody =
  'The Elgin chamber will host a ribbon cutting on Main Street at 10 AM. Neighbors are invited. Parking is on the side street.';

function form(overrides: Record<string, string> = {}) {
  return {
    name: 'Ada Owner',
    organization: 'Elgin Chamber',
    email: 'Ada@Chamber.Example',
    phone: '',
    headline: 'Ribbon cutting on Main Street',
    embargo: '',
    body: releaseBody,
    link: '',
    'cf-turnstile-response': 'token',
    ...overrides,
  };
}

function parsed(overrides: Record<string, string> = {}) {
  const result = parsePressRelease(form(overrides));
  assert.equal(result.honeypot, false);
  if (!result.ok || result.honeypot) throw new Error('expected a valid release');
  return result.release;
}

test('a complete release keeps every field and the reply address', () => {
  const release = parsed({
    phone: '(512) 555-0199',
    embargo: 'Embargoed until Monday 6 AM',
    link: 'https://elgin.example/release',
    body: `${releaseBody}\n\nPhotos are at the link.`,
  });
  assert.equal(release.email, 'ada@chamber.example');
  assert.equal(release.phone, '(512) 555-0199');
  assert.equal(release.embargo, 'Embargoed until Monday 6 AM');
  assert.equal(release.link, 'https://elgin.example/release');
  assert.match(release.body, /Photos are at the link/);

  const mail = pressReleaseMail(release);
  assert.equal(mail.to, pressInbox);
  assert.equal(mail.to, 'howdy@bastropia.com');
  assert.equal(mail.replyTo, 'ada@chamber.example');
  assert.equal(mail.subject, 'Press release: Ribbon cutting on Main Street');
  assert.match(mail.text, /Name: Ada Owner/);
  assert.match(mail.text, /Organization: Elgin Chamber/);
  assert.match(mail.text, /Email: ada@chamber\.example/);
  assert.match(mail.text, /Phone: \(512\) 555-0199/);
  assert.match(mail.text, /Headline: Ribbon cutting on Main Street/);
  assert.match(mail.text, /Release date or embargo: Embargoed until Monday 6 AM/);
  assert.match(mail.text, /Link: https:\/\/elgin\.example\/release/);
  assert.match(mail.text, /Photos are at the link/);
});

test('optional phone, date, and link are named when they are blank', () => {
  const mail = pressReleaseMail(parsed());
  assert.match(mail.text, /Phone: Not given/);
  assert.match(mail.text, /Release date or embargo: Not given/);
  assert.match(mail.text, /Link: Not given/);
});

test('a honeypot is not a release', () => {
  assert.deepEqual(parsePressRelease(form({ bastro_hp: 'https://spam.example' })), { honeypot: true });
  assert.deepEqual(parsePressRelease(form({ company_website: 'filled' })), { honeypot: true });
});

test('missing required fields and a bad email do not count', () => {
  const cases: Array<[Record<string, string>, string]> = [
    [{ name: '  ' }, 'name'],
    [{ organization: '' }, 'organization'],
    [{ email: 'not-an-email' }, 'email'],
    [{ headline: '' }, 'headline'],
    [{ body: 'Too short.' }, 'release'],
    [{ body: '' }, 'release'],
    [{ 'cf-turnstile-response': '' }, 'turnstile'],
  ];
  for (const [overrides, error] of cases) {
    const result = parsePressRelease(form(overrides));
    assert.equal(result.honeypot, false);
    if (result.honeypot || result.ok) throw new Error(`expected ${error}`);
    assert.equal(result.error, error);
  }
});

test('a bad phone or link is rejected and a blank one is kept', () => {
  const phone = parsePressRelease(form({ phone: '555' }));
  assert.equal(phone.honeypot, false);
  if (!phone.honeypot && !phone.ok) assert.equal(phone.error, 'phone');
  assert.equal(parsed({ phone: '' }).phone, '');

  const link = parsePressRelease(form({ link: 'javascript:alert(1)' }));
  assert.equal(link.honeypot, false);
  if (!link.honeypot && !link.ok) assert.equal(link.error, 'link');
  const bare = parsePressRelease(form({ link: 'elgin.example/release' }));
  assert.equal(bare.honeypot, false);
  if (!bare.honeypot && !bare.ok) assert.equal(bare.error, 'link');
  assert.equal(parsed({ link: '' }).link, '');
});

test('a release past the length cap is refused', () => {
  const result = parsePressRelease(form({ body: 'A'.repeat(releaseMax + 1) }));
  assert.equal(result.honeypot, false);
  if (!result.honeypot && !result.ok) assert.equal(result.error, 'release');
});

test('the subject stays one line when the headline has breaks', () => {
  const release = parsed({ headline: 'Main Street\nBcc: spam@example.com' });
  const mail = pressReleaseMail(release);
  assert.equal(mail.subject.includes('\n'), false);
  assert.equal(mail.subject, 'Press release: Main Street Bcc: spam@example.com');
  assert.equal(mail.text.split('\n').some((line) => line.startsWith('Bcc:')), false);
});

test('delivery sends that message and reports a failed send', async () => {
  const release = parsed();
  const sent: PressEmailMessage[] = [];
  const ok = await deliverPressRelease(
    {
      async send(message) {
        sent.push(message);
        return { messageId: 'msg-1' };
      },
    },
    release,
  );
  assert.equal(ok.ok, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'howdy@bastropia.com');
  assert.deepEqual(sent[0].from, pressFrom);
  assert.equal(sent[0].replyTo, release.email);
  assert.equal(sent[0].subject, `Press release: ${release.headline}`);
  assert.match(sent[0].text, new RegExp(release.body));

  const failed = await deliverPressRelease(
    {
      async send() {
        const error = new Error('mailbox unavailable') as Error & { code?: string };
        error.code = 'E_DELIVERY_FAILED';
        throw error;
      },
    },
    release,
  );
  assert.equal(failed.ok, false);
  if (!failed.ok) assert.equal(failed.code, 'E_DELIVERY_FAILED');
  const missing = await deliverPressRelease(null, release);
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, 'missing');
});

test('the mail builder does not drop a field that was parsed', () => {
  const release: PressRelease = parsed({
    name: '<b>Ada</b>',
    organization: 'Elgin Chamber',
    headline: 'Ribbon cutting',
  });
  assert.equal(release.name, 'Ada');
  const mail = pressReleaseMail(release);
  for (const label of ['Name', 'Organization', 'Email', 'Phone', 'Headline', 'Release date or embargo', 'Link']) {
    assert.match(mail.text, new RegExp(`${label}:`));
  }
});
