import assert from 'node:assert/strict';
import test from 'node:test';
import { parseServiceAccountJson, signServiceAccountJwt } from './gaAuth.ts';
import {
  addIsoDays,
  aggregatePageRows,
  buildLiveSnapshot,
  formatChicagoAsOf,
  formatGaDate,
  gaCalendarDay,
  normalizePagePath,
  pageLabel,
  staticViewershipSnapshot,
  townCounts,
} from './gaReports.ts';
import { loadViewership, resetViewershipMemory, type GaCache, type GaKv } from './gaViewership.ts';

function metricReport(values: number[]) {
  return { rows: [{ metricValues: values.map((value) => ({ value: String(value) })) }] };
}

async function rsaPem() {
  const pair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
  const pkcs8 = await crypto.subtle.exportKey('pkcs8', pair.privateKey);
  const bytes = new Uint8Array(pkcs8);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const body = btoa(binary).replace(/(.{64})/g, '$1\n');
  return {
    pem: `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----`,
    publicKey: pair.publicKey,
  };
}

test('service account JSON without a private key is rejected', () => {
  assert.equal(parseServiceAccountJson(''), null);
  assert.equal(parseServiceAccountJson('{'), null);
  assert.equal(parseServiceAccountJson(JSON.stringify({ client_email: 'a@b' })), null);
});

test('a service-account JWT verifies with Web Crypto RS256', async () => {
  const { pem, publicKey } = await rsaPem();
  const jwt = await signServiceAccountJwt(
    { client_email: 'ga@example.iam.gserviceaccount.com', private_key: pem },
    1_700_000_000,
  );
  const [header, claim, signature] = jwt.split('.');
  assert.ok(header && claim && signature);
  const padded = signature.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (signature.length % 4)) % 4);
  const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
  const ok = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    publicKey,
    bytes,
    new TextEncoder().encode(`${header}.${claim}`),
  );
  assert.equal(ok, true);
  const claimPad = claim.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (claim.length % 4)) % 4);
  const payload = JSON.parse(atob(claimPad));
  assert.equal(payload.iss, 'ga@example.iam.gserviceaccount.com');
  assert.equal(payload.aud, 'https://oauth2.googleapis.com/token');
});

test('page paths drop query strings and trailing slashes', () => {
  assert.equal(normalizePagePath('/events/?utm=1'), '/events');
  assert.equal(normalizePagePath('/'), '/');
  assert.equal(normalizePagePath('(not set)'), '');
});

test('top pages add the same path together and keep readable labels', () => {
  const rows = aggregatePageRows({
    rows: [
      { dimensionValues: [{ value: '/events/' }], metricValues: [{ value: '10' }] },
      { dimensionValues: [{ value: '/events?x=1' }], metricValues: [{ value: '5' }] },
      { dimensionValues: [{ value: '/' }], metricValues: [{ value: '8' }] },
    ],
  });
  assert.deepEqual(rows[0], { path: '/events', value: 15 });
  assert.equal(pageLabel('/events'), 'Bastrop County Events Calendar');
  assert.equal(pageLabel('/news/hello-world', { '/news/hello-world': 'Hello world' }), 'Hello world');
});

test('Bastrop County town counts match city names from Texas', () => {
  const counts = townCounts({
    rows: [
      { dimensionValues: [{ value: 'Bastrop' }], metricValues: [{ value: '12' }] },
      { dimensionValues: [{ value: 'Austin' }], metricValues: [{ value: '40' }] },
      { dimensionValues: [{ value: 'Camp Swift' }], metricValues: [{ value: '3' }] },
    ],
  });
  assert.equal(counts.Bastrop, 12);
  assert.equal(counts['Camp Swift'], 3);
  assert.equal(counts.Elgin, 0);
});

test('Chicago as-of labels use America/Chicago', () => {
  const label = formatChicagoAsOf(new Date('2026-12-23T20:42:00Z'));
  assert.match(label, /Dec\. 23, 2026/);
  assert.match(label, /CT$/);
  assert.equal(formatGaDate('2026-11-04'), 'Nov. 4, 2026');
  assert.equal(gaCalendarDay(new Date('2026-12-24T07:30:00Z'), 'America/Los_Angeles'), '2026-12-23');
  assert.equal(addIsoDays('2026-12-23', -1), '2026-12-22');
});

test('a live snapshot fills FAQ and summary copy from the same figures', () => {
  const snapshot = buildLiveSnapshot({
    now: new Date('2026-12-23T20:42:00Z'),
    allTime: metricReport([100, 40, 30, 200]),
    last30: metricReport([80, 35, 25, 12]),
    channels: {
      rows: [
        { dimensionValues: [{ value: 'Direct' }], metricValues: [{ value: '20' }] },
        { dimensionValues: [{ value: 'Email' }], metricValues: [{ value: '10' }] },
      ],
    },
    pages: {
      rows: [{ dimensionValues: [{ value: '/events' }], metricValues: [{ value: '18' }] }],
    },
    texas: metricReport([9, 11]),
    towns: {
      rows: [
        { dimensionValues: [{ value: 'Bastrop' }], metricValues: [{ value: '4' }] },
        { dimensionValues: [{ value: 'Smithville' }], metricValues: [{ value: '1' }] },
      ],
    },
    realtimeUsers: 2,
  });
  assert.equal(snapshot.live, true);
  assert.equal(snapshot.analyticsGroups[0]?.stats[0]?.value, '100');
  assert.equal(snapshot.website.stats[1]?.value, '9');
  assert.match(snapshot.townLine, /Bastrop 4/);
  assert.match(snapshot.faqs[0]?.a ?? '', /100 page views/);
  assert.match(snapshot.summary, /100 page views/);
  assert.match(snapshot.analyticsGroups[0]?.period ?? '', /As of /);
  assert.doesNotMatch(JSON.stringify(snapshot), /TikTok|Instagram/i);
});

test('missing credentials keep the static Jan. 1 figures', async () => {
  resetViewershipMemory();
  const snapshot = await loadViewership({ serviceAccountJson: '' });
  assert.equal(snapshot.live, false);
  assert.equal(snapshot.analyticsGroups[0]?.stats[0]?.value, '21,340');
  assert.equal(snapshot.faqs[0]?.a, staticViewershipSnapshot().faqs[0]?.a);
});

test('YouTube and Facebook copy uses the Jan. 1 figures on fallback and live summaries', () => {
  const fallback = staticViewershipSnapshot();
  const socialFaq = fallback.faqs.find((faq) => faq.q === 'What are the Bastropia YouTube and Facebook figures?');
  assert.match(socialFaq?.a ?? '', /26 subscribers and 102 videos/);
  assert.match(socialFaq?.a ?? '', /about 2,700 views/);
  assert.match(socialFaq?.a ?? '', /394 followers/);
  assert.match(socialFaq?.a ?? '', /109\.8K views/);
  assert.match(socialFaq?.a ?? '', /12,489 came from ads/);
  assert.match(socialFaq?.a ?? '', /https:\/\/www\.facebook\.com\/bastropia/);
  assert.match(socialFaq?.a ?? '', /https:\/\/www\.youtube\.com\/@Bastropia\?sub_confirmation=1/);
  assert.doesNotMatch(socialFaq?.a ?? '', /9,459|556|23 subscribers|62 videos|impressions, 847|24 subscribers and 78 videos|234 followers|44\.9K views/);
  assert.match(fallback.summary, /394 followers/);
  assert.match(fallback.summary, /about 2,700 views/);
  assert.doesNotMatch(fallback.summary, /Nov\. 9 to Dec\. 8|556 total views|234 followers|about 1,800 views/);

  const live = buildLiveSnapshot({
    now: new Date('2026-12-23T20:42:00Z'),
    allTime: metricReport([100, 40, 30, 200]),
    last30: metricReport([80, 35, 25, 12]),
    channels: {
      rows: [{ dimensionValues: [{ value: 'Direct' }], metricValues: [{ value: '20' }] }],
    },
    pages: {
      rows: [{ dimensionValues: [{ value: '/events' }], metricValues: [{ value: '18' }] }],
    },
    texas: metricReport([9, 11]),
    towns: {
      rows: [{ dimensionValues: [{ value: 'Bastrop' }], metricValues: [{ value: '4' }] }],
    },
  });
  const liveFaq = live.faqs.find((faq) => faq.q === 'What are the Bastropia YouTube and Facebook figures?');
  assert.equal(liveFaq?.a, socialFaq?.a);
  assert.match(live.summary, /394 followers/);
  assert.match(live.summary, /109\.8K views/);
  assert.doesNotMatch(live.summary, /Nov\. 9 to Dec\. 8|556 total views|234 followers|44\.9K views/);
  assert.doesNotMatch(JSON.stringify({ fallback, live }), /TikTok|Instagram/i);
});

test('a failed Analytics call falls back to the static figures', async () => {
  resetViewershipMemory();
  const { pem } = await rsaPem();
  const snapshot = await loadViewership({
    serviceAccountJson: JSON.stringify({
      client_email: 'ga@example.iam.gserviceaccount.com',
      private_key: pem,
    }),
    fetcher: async () => new Response('nope', { status: 500 }),
    cache: null,
  });
  assert.equal(snapshot.live, false);
  assert.equal(snapshot.topPages.rows[0]?.value, 1744);
});

test('a successful Analytics load is cached and reused', async () => {
  resetViewershipMemory();
  const { pem } = await rsaPem();
  let calls = 0;
  const store = new Map<string, string>();
  const kv: GaKv = {
    async get(key) {
      const value = store.get(key);
      return value ? JSON.parse(value) : null;
    },
    async put(key, value) {
      store.set(key, value);
    },
  };
  const cacheStore = new Map<string, string>();
  const cache: GaCache = {
    async match(request) {
      const value = cacheStore.get(request.url);
      return value ? new Response(value) : undefined;
    },
    async put(request, response) {
      cacheStore.set(request.url, await response.text());
    },
  };

  const fetcher: typeof fetch = async (input) => {
    calls += 1;
    const url = String(input);
    if (url.includes('oauth2.googleapis.com/token')) {
      return Response.json({ access_token: 'tok' });
    }
    if (url.includes(':batchRunReports')) {
      return Response.json({
        reports: [
          metricReport([100, 40, 30, 200]),
          metricReport([80, 35, 25, 12]),
          { rows: [{ dimensionValues: [{ value: 'Direct' }], metricValues: [{ value: '20' }] }] },
          { rows: [{ dimensionValues: [{ value: '/events' }], metricValues: [{ value: '18' }] }] },
          metricReport([9, 11]),
        ],
      });
    }
    if (url.includes(':runRealtimeReport')) {
      return Response.json({ rows: [{ metricValues: [{ value: '3' }] }] });
    }
    return Response.json({
      rows: [{ dimensionValues: [{ value: 'Bastrop' }], metricValues: [{ value: '4' }] }],
    });
  };

  const options = {
    serviceAccountJson: JSON.stringify({
      client_email: 'ga@example.iam.gserviceaccount.com',
      private_key: pem,
    }),
    fetcher,
    kv,
    cache,
    now: new Date('2026-12-23T20:42:00Z'),
  };
  const first = await loadViewership(options);
  assert.equal(first.live, true);
  assert.equal(first.realtimeUsers, 3);
  const afterFirst = calls;
  resetViewershipMemory();
  const second = await loadViewership(options);
  assert.equal(second.live, true);
  assert.equal(second.analyticsGroups[0]?.stats[0]?.value, '100');
  assert.ok(calls > afterFirst, 'realtime can refresh on a cache hit');
  assert.ok(calls < afterFirst + 4, 'cached reports skip the batch Analytics calls');
});
