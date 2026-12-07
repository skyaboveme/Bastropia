import assert from 'node:assert/strict';
import test from 'node:test';
import { REDIRECT_PERMISSION, rulesetDenied } from './ensure-https-redirect.mjs';

test('a ruleset 403 names the Dynamic Redirect permission and does not throw', () => {
  const message = rulesetDenied(403, [{ code: 10000, message: 'Authentication error' }]);
  assert.match(message, /Skipping the zone redirect rule/);
  assert.match(message, new RegExp(REDIRECT_PERMISSION.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(message, /CLOUDFLARE_API_TOKEN/);
  assert.match(message, /will not change those redirects/);
  assert.equal(REDIRECT_PERMISSION, 'Zone → Dynamic Redirect → Edit');
});

test('a normal ruleset failure is not treated as a token skip', () => {
  assert.equal(rulesetDenied(400, [{ code: 20000, message: 'Invalid' }]), '');
  assert.equal(rulesetDenied(404, []), '');
});
