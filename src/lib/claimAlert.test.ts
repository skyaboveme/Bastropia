import assert from 'node:assert/strict';
import test from 'node:test';
import { claimAlertMessage, publicListingUrl, sendClaimAlert } from './claimAlert.ts';

test('a claim alert names the business, claimant, and outreach fields', () => {
  const message = claimAlertMessage({
    kind: 'claim',
    name: 'Ada Plumbing',
    listingUrl: 'https://bastropia.com/ada-plumbing',
    claimantName: 'Ada Owner',
    email: 'ada@shop.example',
    phone: '512-555-0199',
    at: '2026-12-06T15:00:00.000Z',
    utmSource: 'kit',
    utmCampaign: 'claim-email',
    listingSlug: 'ada-plumbing',
    heardFrom: 'kit-email',
  });
  assert.equal(message.to, 'yhb21cpv@mail.grokbot.com');
  assert.equal(message.subject, 'Claim: Ada Plumbing');
  assert.match(message.text, /Business name: Ada Plumbing/);
  assert.match(message.text, /Listing URL: https:\/\/bastropia.com\/ada-plumbing/);
  assert.match(message.text, /Claimant name: Ada Owner/);
  assert.match(message.text, /Email: ada@shop.example/);
  assert.match(message.text, /Phone: 512-555-0199/);
  assert.match(message.text, /utm_source: kit/);
  assert.match(message.text, /Heard from: Kit email/);
  assert.equal(publicListingUrl('/ada-plumbing', 'ada-plumbing'), 'https://bastropia.com/ada-plumbing');
});

test('a failed alert does not throw', async () => {
  const alert = {
    kind: 'claim' as const,
    name: 'Ada Plumbing',
    listingUrl: 'https://bastropia.com/ada-plumbing',
    claimantName: 'Ada',
    email: 'ada@shop.example',
    phone: '',
    at: '2026-12-06T15:00:00.000Z',
  };
  assert.equal(await sendClaimAlert(undefined, alert), false);
  assert.equal(
    await sendClaimAlert(
      {
        async send() {
          throw new Error('mail down');
        },
      },
      alert,
    ),
    false,
  );
});
