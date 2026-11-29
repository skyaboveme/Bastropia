import assert from 'node:assert/strict';
import test from 'node:test';
import { eatListingImage, isEatPlace } from './eatsList.ts';
import { readSpecial } from './specialIntake.ts';

test('eats keeps food-and-drink categories and drops name lookalikes', () => {
  for (const category of [
    'Restaurants',
    'Restaurant',
    'Bakeries / Baked Goods',
    'Coffee / Beverage Shops',
    'Food Trucks',
    'Wineries / Wine Shops / Breweries',
    'Lounges / Bar',
    'Catering',
    'Brewery and restaurant',
    'Food Service / Support Services',
  ]) {
    assert.equal(isEatPlace({ category }), true, category);
  }
  for (const category of [
    'Hair Salons / Barber Shops',
    'Realtors',
    'Real Estate Development',
    'Non-Profits',
    'Art Education',
  ]) {
    assert.equal(isEatPlace({ category }), false, category);
  }
});

test('a partner restaurant uses its own hero photo, and a logo is not treated as a photo', () => {
  const photo = eatListingImage({ partnerSlug: '602Brewing' });
  assert.equal(photo?.kind, 'photo');
  assert.equal(photo?.src, '/images/businesses/602/history.webp');
  assert.match(photo?.alt || '', /602 Brewing/);

  const logo = eatListingImage({ logo: '/directory/logo/biz-1?v=1' });
  assert.deepEqual(logo, { src: '/directory/logo/biz-1?v=1', alt: '', kind: 'logo' });
  assert.equal(eatListingImage({}), null);
});

test('a special is kept for review only when the restaurant, offer, and phone are usable', () => {
  const ok = readSpecial({
    restaurant: 'Casa Chapala',
    town: 'Bastrop',
    title: 'Taco Tuesday',
    details: 'Cantina tacos are $3.50 all day.',
    when: 'Tuesdays, 11 a.m.–9 p.m.',
    contact: 'Maria Lopez',
    phone: '(512) 555-0100',
    email: 'maria@example.com',
    website: 'https://example.com/specials',
  });
  assert.equal(ok.ok, true);
  if (!ok.ok) return;
  assert.equal(ok.summary, 'Taco Tuesday at Casa Chapala in Bastrop');
  assert.equal(ok.fields.website, 'https://example.com/specials');
  assert.equal(ok.fields.email, 'maria@example.com');

  assert.equal(readSpecial({ phone: '5125550100' }).ok, false);
  assert.deepEqual(
    readSpecial({
      restaurant: 'Casa Chapala',
      town: 'Bastrop',
      title: 'Taco Tuesday',
      details: 'Cantina tacos are $3.50 all day.',
      when: 'Tuesdays',
      contact: 'Maria Lopez',
      phone: '555',
    }),
    { ok: false, error: 'phone' },
  );
  const badTown = readSpecial({
    restaurant: 'Casa Chapala',
    town: 'Austin',
    title: 'Taco Tuesday',
    details: 'Cantina tacos are $3.50 all day.',
    when: 'Tuesdays',
    contact: 'Maria Lopez',
    phone: '5125550100',
  });
  assert.deepEqual(badTown, { ok: false, error: 'details' });
});
