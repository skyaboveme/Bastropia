import assert from 'node:assert/strict';
import test from 'node:test';
import { newsletterDailyTagId, newsletterFormId, newsletterWeeklyTagId } from '../data/site.ts';
import { kitLogLine, parseNewsletterFields, subscribeNewsletter } from './newsletterSubscribe.ts';

const calls: { url: string; key: string; body: string }[] = [];

function mockFetch(status = 201, id = 41): typeof fetch {
  return (async (input, init) => {
    calls.push({
      url: String(input),
      key: String((init?.headers as Record<string, string>)['X-Kit-Api-Key'] || ''),
      body: String(init?.body || ''),
    });
    const url = String(input);
    if (url.endsWith('/v4/subscribers')) {
      return new Response(JSON.stringify({ subscriber: { id, state: 'active' } }), { status });
    }
    return new Response('{}', { status });
  }) as typeof fetch;
}

test('a weekly signup parses the cadence tag and extra tags', () => {
  const parsed = parseNewsletterFields({
    email_address: ' Neighbor@Example.com ',
    list: 'weekly',
    from: '/newsletter',
    tags: ['25696354', '0', 'nope'],
  });
  assert.equal(parsed.skip, false);
  if (parsed.skip) return;
  assert.equal(parsed.email, 'neighbor@example.com');
  assert.equal(parsed.list, 'weekly');
  assert.deepEqual(parsed.tagIds, [newsletterWeeklyTagId, 25696354]);
  assert.equal(parsed.referrer, 'https://bastropia.com/newsletter');
});

test('a filled honeypot skips Kit', () => {
  assert.deepEqual(parseNewsletterFields({ email_address: 'a@b.co', bastro_hp: 'http://spam' }), { skip: true });
});

test('subscribe posts to the Kit form and the daily tag without calling the network', async () => {
  calls.length = 0;
  const result = await subscribeNewsletter(
    {
      email: 'reader@example.com',
      list: 'daily',
      tagIds: [newsletterDailyTagId],
      referrer: 'https://bastropia.com/',
    },
    'test-key',
    mockFetch(),
  );
  assert.deepEqual(result, { ok: true, state: 'active' });
  assert.equal(calls.length, 3);
  assert.equal(calls[0].url, 'https://api.kit.com/v4/subscribers');
  assert.equal(calls[0].key, 'test-key');
  assert.match(calls[0].body, /reader@example.com/);
  assert.equal(calls[1].url, `https://api.kit.com/v4/forms/${newsletterFormId}/subscribers/41`);
  assert.equal(calls[1].body, JSON.stringify({ referrer: 'https://bastropia.com/' }));
  assert.equal(calls[2].url, `https://api.kit.com/v4/tags/${newsletterDailyTagId}/subscribers/41`);
  assert.equal(calls[2].body, '{}');
});

test('a missing key does not call Kit', async () => {
  calls.length = 0;
  const result = await subscribeNewsletter(
    { email: 'reader@example.com', list: 'weekly', tagIds: [newsletterWeeklyTagId], referrer: 'https://bastropia.com' },
    '  ',
    mockFetch(),
  );
  assert.deepEqual(result, { ok: false, error: 'config' });
  assert.equal(calls.length, 0);
});

test('a Kit rejection stays an error and the log drops the address', async () => {
  const result = await subscribeNewsletter(
    { email: 'reader@example.com', list: 'daily', tagIds: [newsletterDailyTagId], referrer: 'https://bastropia.com' },
    'test-key',
    mockFetch(422),
  );
  assert.deepEqual(result, { ok: false, error: 'send' });
  assert.equal(calls.at(-1)?.url, 'https://api.kit.com/v4/subscribers');
  const line = kitLogLine('form', 422, '{"errors":["reader@example.com must already exist"]}');
  assert.match(line, /newsletter kit form 422/);
  assert.equal(line.includes('reader@example.com'), false);
  assert.match(line, /\[email\]/);
});

test('a rejected Kit key is a config failure', async () => {
  const result = await subscribeNewsletter(
    { email: 'reader@example.com', list: 'weekly', tagIds: [newsletterWeeklyTagId], referrer: 'https://bastropia.com' },
    'test-key',
    mockFetch(401),
  );
  assert.deepEqual(result, { ok: false, error: 'config' });
});
