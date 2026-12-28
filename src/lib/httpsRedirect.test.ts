import assert from 'node:assert/strict';
import test from 'node:test';
import { HSTS_HEADER, canonicalRedirect, requestIsHttp } from './httpsRedirect.ts';

function redirect(url: string, headers?: HeadersInit) {
  return canonicalRedirect(new Request(url, { headers }));
}

test('plain HTTP on the apex and www goes to the HTTPS apex', () => {
  const home = redirect('http://bastropia.com/');
  assert.equal(home?.status, 301);
  assert.equal(home?.headers.get('location'), 'https://bastropia.com/');
  assert.equal(home?.headers.get('strict-transport-security'), null);

  const www = redirect('http://www.bastropia.com/news');
  assert.equal(www?.status, 301);
  assert.equal(www?.headers.get('location'), 'https://bastropia.com/news');

  const query = redirect('http://bastropia.com/events?x=1');
  assert.equal(query?.headers.get('location'), 'https://bastropia.com/events?x=1');

  const wwwQuery = redirect('http://www.bastropia.com/events?x=1&y=2');
  assert.equal(wwwQuery?.headers.get('location'), 'https://bastropia.com/events?x=1&y=2');
});

test('HTTPS www still folds onto the apex and names HSTS', () => {
  const response = redirect('https://www.bastropia.com/news?x=1');
  assert.equal(response?.status, 301);
  assert.equal(response?.headers.get('location'), 'https://bastropia.com/news?x=1');
  assert.equal(response?.headers.get('strict-transport-security'), HSTS_HEADER);
});

test('the HTTPS apex is left alone', () => {
  assert.equal(redirect('https://bastropia.com/'), null);
  assert.equal(redirect('https://bastropia.com/news?x=1'), null);
});

test('a trailing slash and a renamed partner slug fold in the same hop as www', () => {
  const slash = redirect('https://www.bastropia.com/news/');
  assert.equal(slash?.status, 301);
  assert.equal(slash?.headers.get('location'), 'https://bastropia.com/news');

  const partner = redirect('https://bastropia.com/BarronHomes');
  assert.equal(partner?.headers.get('location'), 'https://bastropia.com/barron');

  const brewery = redirect('http://www.bastropia.com/602-brewing-company');
  assert.equal(brewery?.headers.get('location'), 'https://bastropia.com/602');

  const coffee = redirect('https://bastropia.com/mr-brew-coffee');
  assert.equal(coffee?.headers.get('location'), 'https://bastropia.com/mrbrew');

  const mobile = redirect('https://bastropia.com/bastrop-mobile');
  assert.equal(mobile?.headers.get('location'), 'https://bastropia.com/bastropmobile');

  const answered = redirect('https://bastropia.com/about-bastropia');
  assert.equal(answered?.status, 301);
  assert.equal(answered?.headers.get('location'), 'https://bastropia.com/about');

  const featured = redirect('https://bastropia.com/ZmVhdHVyZW?utm_source=kit&utm_campaign=featured-90');
  assert.equal(featured?.status, 301);
  assert.equal(featured?.headers.get('location'), 'https://bastropia.com/featured-special?utm_source=kit&utm_campaign=featured-90');

  const featuredSlash = redirect('https://bastropia.com/ZmVhdHVyZW/');
  assert.equal(featuredSlash?.headers.get('location'), 'https://bastropia.com/featured-special');
});

test('local dev hosts are not sent to production', () => {
  assert.equal(redirect('http://127.0.0.1:4321/'), null);
  assert.equal(redirect('http://localhost:4321/news?x=1'), null);
  assert.equal(redirect('http://[::1]:4321/'), null);
});

test('X-Forwarded-Proto and cf-visitor can mark an https URL as http', () => {
  const forwarded = redirect('https://bastropia.com/news', { 'x-forwarded-proto': 'http' });
  assert.equal(forwarded?.headers.get('location'), 'https://bastropia.com/news');
  assert.equal(forwarded?.headers.get('strict-transport-security'), HSTS_HEADER);
  assert.equal(requestIsHttp(new Request('https://bastropia.com/', { headers: { 'x-forwarded-proto': 'HTTP, https' } })), true);

  const visitor = redirect('https://www.bastropia.com/events?x=1', { 'cf-visitor': '{"scheme":"http"}' });
  assert.equal(visitor?.headers.get('location'), 'https://bastropia.com/events?x=1');

  assert.equal(redirect('https://bastropia.com/', { 'x-forwarded-proto': 'https', 'cf-visitor': '{"scheme":"https"}' }), null);
  assert.equal(redirect('https://bastropia.com/', { 'cf-visitor': 'not-json' }), null);
});
