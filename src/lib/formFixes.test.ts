import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { claimErrorLocation } from './directoryClaim.ts';
import { notifySpecialIntake, specialDeskMessage } from './formspree.ts';
import { ownerLoginRedirect } from './ownerAuth.ts';
import { mountTurnstiles, pendingTurnstiles, turnstileScript, type TurnstileNode } from './turnstileMount.ts';

function node(attrs: Record<string, string> = {}, iframe = false): TurnstileNode & { attrs: Record<string, string> } {
  const store = { ...attrs };
  return {
    attrs: store,
    getAttribute(name) {
      return store[name] ?? null;
    },
    setAttribute(name, value) {
      store[name] = value;
    },
    querySelector(selector) {
      return selector === 'iframe' && iframe ? {} : null;
    },
  };
}

test('directory submit renders the same error banners as tips, and success goes to the thanks page', () => {
  const page = readFileSync(new URL('../pages/directory/submit.astro', import.meta.url), 'utf8');
  const api = readFileSync(new URL('../pages/api/business-submit.ts', import.meta.url), 'utf8');
  const errors = readFileSync(new URL('../components/FormError.astro', import.meta.url), 'utf8');
  assert.match(page, /export const prerender = false/);
  assert.match(page, /<FormError/);
  assert.match(errors, /role="alert"/);
  assert.match(errors, /details:/);
  assert.match(errors, /save:/);
  assert.match(api, /\/directory\/submit\?error=details/);
  assert.match(api, /\/directory\/submit\?error=save/);
  assert.match(api, /\/thanks\?id=\$\{id\}&kind=business/);
});

test('a restaurant special notifies the desk and still counts as saved when mail is missing', async () => {
  const record = {
    id: 'BAS-1',
    summary: 'Taco Tuesday at Ada in Bastrop',
    fields: { restaurant: 'Ada', town: 'Bastrop', title: 'Taco Tuesday', email: 'ada@example.com' },
  };
  const message = specialDeskMessage(record);
  assert.match(message.subject, /Restaurant special/);
  assert.match(message.text, /Ada/);

  let posts = 0;
  const sent = await notifySpecialIntake(record, {
    endpoint: 'https://formspree.test/f/example',
    notify: async () => {
      posts += 1;
      return true;
    },
    sendMail: async () => true,
    binding: { send: async () => ({}) },
  });
  assert.equal(sent, true);
  assert.equal(posts, 1);

  const skipped = await notifySpecialIntake(record, {
    endpoint: '',
    notify: async () => {
      throw new Error('should not post');
    },
    sendMail: async (binding) => {
      assert.equal(binding, undefined);
      return false;
    },
  });
  assert.equal(skipped, false);

  const route = readFileSync(new URL('../pages/api/intake.ts', import.meta.url), 'utf8');
  const start = route.indexOf("built.record.type === 'special'");
  const special = route.slice(start, route.indexOf('formspreeIntakeTypes.has', start));
  assert.match(special, /notifySpecialIntake/);
  assert.doesNotMatch(special, /error=save/);
});

test('a claim error with no listing id lands on /claim, and a known id stays on the form', () => {
  assert.equal(claimErrorLocation({ error: 'claim' }), '/claim?error=claim');
  assert.equal(claimErrorLocation({ listingId: '   ', error: 'form' }), '/claim?error=form');
  assert.equal(
    claimErrorLocation({ listingId: 'bizabc123', error: 'turnstile', utmSource: 'kit', heardFrom: 'kit-email' }),
    '/directory/claim?id=bizabc123&error=turnstile&utm_source=kit&heard_from=kit-email',
  );
  const page = readFileSync(new URL('../pages/directory/claim.astro', import.meta.url), 'utf8');
  const land = readFileSync(new URL('../pages/claim.astro', import.meta.url), 'utf8');
  assert.match(page, /\/claim\?error=/);
  assert.match(land, /<FormError/);
});

test('a failed owner magic-link send is an error, not a success note', () => {
  assert.equal(ownerLoginRedirect(true), '/owner?check=1');
  assert.equal(ownerLoginRedirect(false), '/owner?error=signin');
  const api = readFileSync(new URL('../pages/api/owner-login.ts', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../pages/owner/index.astro', import.meta.url), 'utf8');
  const errors = readFileSync(new URL('../components/FormError.astro', import.meta.url), 'utf8');
  assert.match(api, /ownerLoginRedirect\(false\)/);
  assert.match(page, /<FormError/);
  assert.match(errors, /signin:/);
  assert.match(errors, /role="alert"/);
});

test('Turnstile mounts once on astro:page-load and waits for the script', () => {
  const fresh = node();
  const done = node({ 'data-rendered': '1' });
  const framed = node({}, true);
  assert.equal(pendingTurnstiles([fresh, done, framed]).length, 1);

  const rendered: TurnstileNode[] = [];
  const left = mountTurnstiles([fresh, done], {
    render(target) {
      rendered.push(target);
    },
  });
  assert.deepEqual(left, []);
  assert.equal(rendered.length, 1);
  assert.equal(fresh.getAttribute('data-rendered'), '1');

  const again = mountTurnstiles([fresh], { render() { throw new Error('twice'); } });
  assert.deepEqual(again, []);

  const waiting = node();
  assert.equal(mountTurnstiles([waiting], null).length, 1);
  assert.equal(waiting.getAttribute('data-rendered'), null);

  const layout = readFileSync(new URL('../layouts/BaseLayout.astro', import.meta.url), 'utf8');
  const press = readFileSync(new URL('../pages/press-release.astro', import.meta.url), 'utf8');
  const claim = readFileSync(new URL('../pages/directory/claim.astro', import.meta.url), 'utf8');
  assert.match(layout, /bootTurnstile/);
  assert.match(readFileSync(new URL('./turnstileMount.ts', import.meta.url), 'utf8'), /astro:page-load/);
  assert.match(turnstileScript, /render=explicit/);
  assert.doesNotMatch(press, /is:inline[^>]*turnstile/);
  assert.doesNotMatch(claim, /is:inline[^>]*turnstile/);
  assert.match(press, /cf-turnstile/);
  assert.match(claim, /cf-turnstile/);
});
