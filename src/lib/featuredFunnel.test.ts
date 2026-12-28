import assert from 'node:assert/strict';
import test from 'node:test';
import {
  featuredFunnelEventParams,
  featuredFunnelFromSearch,
  featuredFunnelSearch,
  sanitizeFeaturedFunnel,
  withFeaturedFunnel,
} from './featuredFunnel.ts';

test('featured funnel tokens are sanitized and kept on the next URL', () => {
  const clean = sanitizeFeaturedFunnel({
    utm_source: 'Kit',
    utm_medium: 'Email',
    utm_campaign: 'featured-90',
    utm_content: 'hero',
    ref: 'Ad-1',
  });
  assert.deepEqual(clean, {
    utmSource: 'kit',
    utmMedium: 'email',
    utmCampaign: 'featured-90',
    utmContent: 'hero',
    ref: 'ad-1',
  });
  assert.equal(
    featuredFunnelSearch(clean),
    'utm_source=kit&utm_medium=email&utm_campaign=featured-90&utm_content=hero&ref=ad-1',
  );
  assert.equal(
    withFeaturedFunnel('/claim', clean),
    '/claim?utm_source=kit&utm_medium=email&utm_campaign=featured-90&utm_content=hero&ref=ad-1',
  );
  assert.equal(
    withFeaturedFunnel('/directory/claim?id=bizabc123', clean),
    '/directory/claim?id=bizabc123&utm_source=kit&utm_medium=email&utm_campaign=featured-90&utm_content=hero&ref=ad-1',
  );
});

test('junk campaign values are dropped', () => {
  const junk = featuredFunnelFromSearch('utm_source=<script>&utm_medium=has spaces&utm_campaign=ok_campaign&ref=../x');
  assert.deepEqual(junk, {
    utmSource: '',
    utmMedium: '',
    utmCampaign: 'ok_campaign',
    utmContent: '',
    ref: '',
  });
  assert.deepEqual(featuredFunnelEventParams(junk), { utm_campaign: 'ok_campaign' });
});
