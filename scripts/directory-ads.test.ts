import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { directoryFounding, directoryProducts, type DirectoryAdSlot } from '../src/data/directoryAds.ts';
import {
  insertPartnerOfferPage,
  partnerExampleOrder,
  partnerOfferCta,
  partnerOfferCtaLabel,
  partnerOfferDescription,
  partnerOfferInquiry,
  partnerOfferPath,
  partnerOfferPrice,
  partnerExampleNotes,
  partnerOfferSavings,
  partnerOfferTitle,
  standaloneTotal,
} from '../src/data/partnerOffer.ts';
import { publishedPartners } from '../src/data/partners.ts';
import { siteName } from '../src/data/site.ts';
import { money } from '../src/lib/format.ts';
import { directoryEntries } from '../src/data/directory.ts';
import {
  composeDirectoryFeed,
  directoryFoundingNote,
  directoryInquireHref,
  houseDirectoryPromo,
  listingIsFeatured,
  pickDirectorySlot,
  pinDirectoryFeatured,
  promoFromSlot,
  resolveDirectorySpotlight,
  rotateFair,
} from '../src/lib/directoryAds.ts';
import { directoryAdContext, directoryAdvertiserPins, filterDirectoryRows, toDirectoryCard } from '../src/lib/directoryView.ts';
import { entryToIndexRow } from '../src/lib/directoryIndex.ts';

const slots: DirectoryAdSlot[] = [
  {
    id: 'spotlight-hvac-elgin',
    kind: 'spotlight',
    name: 'String Prairie Heating & Air',
    line: 'Heating & AC in Elgin',
    href: '/StringPrairieHeatingandAir',
    towns: ['Elgin'],
    categories: ['home-repair'],
    start: '2026-11-01',
    end: '2026-12-31',
  },
  {
    id: 'spotlight-elgin',
    kind: 'spotlight',
    name: 'Elgin Sponsor',
    line: 'Businesses in Elgin',
    href: '/elgin',
    towns: ['Elgin'],
    start: '2026-11-01',
    end: '2026-12-31',
  },
  {
    id: 'spotlight-old',
    kind: 'spotlight',
    name: 'Old',
    line: 'Old',
    href: '/old',
    start: '2026-01-01',
    end: '2026-02-01',
  },
  {
    id: 'infeed-food',
    kind: 'infeed',
    name: 'Cafe',
    line: 'Lunch in Bastrop',
    href: '/cafe',
    categories: ['food-drink'],
    start: '2026-11-01',
    end: '2026-12-31',
  },
];

test('directory prices stay in one list', () => {
  const price = (id: string) => directoryProducts.find((item) => item.id === id);
  assert.equal(price('free')?.price, 0);
  assert.equal(price('featured')?.price, 19.95);
  assert.equal(price('featured')?.name, 'Bastropia Featured Business');
  assert.equal(price('featured')?.foundingPrice, null);
  assert.equal(price('spotlight')?.price, 99);
  assert.equal(price('spotlight')?.foundingPrice, null);
  assert.equal(price('partner')?.price, 499);
  assert.equal(price('partner')?.term, 'year');
  assert.match(price('partner')?.summary || '', /Featured Business/);
  assert.equal((price('partner')?.summary || '').includes('199'), false);
  assert.equal(directoryFoundingNote(price('featured')!), '');
  assert.equal(directoryFounding.slots, 50);
  assert.equal(directoryFounding.months, 12);
  assert.match(directoryInquireHref('featured', 'Ada Plumbing'), /product=featured/);
  assert.match(directoryInquireHref('featured', 'Ada Plumbing'), /business=Ada(\+|%20)Plumbing/);
  assert.equal(directoryInquireHref(), '/advertise#directory');
});

test('featured pins rotate and stay inside the matches', () => {
  const rows = [
    { id: 'a', n: 'Alpha', r: 3, b: '' },
    { id: 'b', n: 'Beta', r: 0, b: 'Featured' },
    { id: 'c', n: 'Gamma', r: 0, b: 'Featured' },
    { id: 'd', n: 'Delta', r: 0, b: 'Featured' },
    { id: 'e', n: 'Echo', r: 0, b: 'Featured' },
    { id: 'f', n: 'Fox', r: 2, b: '' },
  ];
  const pinned = pinDirectoryFeatured(rows, '2026-11-23', 3);
  assert.equal(pinned.length, rows.length);
  assert.deepEqual(pinned.slice(0, 3).map((row) => row.b), ['Featured', 'Featured', 'Featured']);
  assert.equal(pinned.filter((row) => row.b === 'Featured').length, 4);
  const leads = new Set<string>();
  for (let day = 1; day <= 4; day += 1) {
    const next = pinDirectoryFeatured(rows, `2026-11-${String(day).padStart(2, '0')}`, 3);
    leads.add(next[0].id);
    assert.equal(next.slice(0, 3).filter((row) => row.b === 'Featured').length, 3);
    assert.equal(next.filter((row) => row.b === 'Featured').length, 4);
  }
  assert.ok(leads.size > 1);
  const only = rotateFair([{ id: 'solo' }], '2026-11-23', 3);
  assert.deepEqual(only, [{ id: 'solo' }]);
});

test('spotlight prefers the town and category, and expired slots stay off', () => {
  const specific = pickDirectorySlot('spotlight', { town: 'Elgin', category: 'home-repair' }, '2026-11-23', slots);
  assert.equal(specific?.id, 'spotlight-hvac-elgin');
  const townOnly = pickDirectorySlot('spotlight', { town: 'Elgin', category: 'food-drink' }, '2026-11-23', slots);
  assert.equal(townOnly?.id, 'spotlight-elgin');
  const none = pickDirectorySlot('spotlight', { town: 'Bastrop', category: 'food-drink' }, '2026-11-23', slots);
  assert.equal(none, null);
  const expired = pickDirectorySlot('spotlight', { town: 'Elgin', category: 'home-repair' }, '2026-01-15', slots);
  assert.equal(expired?.id, 'spotlight-old');
  const promo = promoFromSlot(specific!);
  assert.equal(promo.label, 'Sponsored');
  assert.match(promo.line, /String Prairie/);
  assert.equal(promo.title, 'Heating & AC in Elgin');
  const house = resolveDirectorySpotlight({ town: 'Paige' }, '2026-11-23', []);
  assert.equal(house, null);
  const placeholder = houseDirectoryPromo('spotlight', { town: 'Paige' });
  assert.equal(placeholder.id, 'house-spotlight');
  assert.equal(placeholder.label, 'Advertise');
  assert.match(placeholder.line, /\$99/);
});

test('in-feed follows every ten results and a short list still gets one', () => {
  const cards = (count: number) => Array.from({ length: count }, (_, index) => ({ id: String(index), badges: index === 0 ? ['Featured'] : [] }));
  const full = composeDirectoryFeed(cards(24), { category: 'food-drink' }, '2026-11-23', slots);
  const ads = full.filter((item) => item.kind === 'ad');
  assert.equal(ads.length, 3);
  assert.equal(full[3].kind, 'ad');
  if (full[3].kind === 'ad') assert.equal(full[3].ad.id, 'house-spotlight');
  assert.equal(full[11].kind, 'ad');
  if (full[11].kind === 'ad') assert.equal(full[11].ad.id, 'infeed-food');
  const short = composeDirectoryFeed(cards(4).map((card) => ({ ...card, badges: [] })), {}, '2026-11-23', []);
  assert.equal(short[0].kind, 'card');
  assert.equal(short[3].kind, 'ad');
  if (short[3].kind === 'ad') assert.match(short[3].ad.line, /Spotlight/);
  assert.equal(short[4].kind, 'ad');
  if (short[4].kind === 'ad') assert.equal(short[4].ad.title, 'Your business here');
  assert.equal(short.at(-1)?.kind, 'ad');
  if (short.at(-1)?.kind === 'ad') assert.match(short.at(-1)!.ad.title, /Advertise on Bastropia/);
  const house = houseDirectoryPromo('infeed', {});
  assert.equal(house.placement, 'directory-infeed');
});

test('fewer than three results get one placeholder ad', () => {
  const cards = (count: number) => Array.from({ length: count }, (_, index) => ({ id: String(index), badges: [] as string[] }));
  for (const count of [1, 2]) {
    const feed = composeDirectoryFeed(cards(count), {}, '2026-11-23', []);
    const ads = feed.filter((item) => item.kind === 'ad');
    assert.equal(ads.length, 1, `${count} results`);
    assert.equal(feed.filter((item) => item.kind === 'card').length, count);
  }
  const three = composeDirectoryFeed(cards(3), {}, '2026-11-23', []);
  assert.equal(three.filter((item) => item.kind === 'ad').length, 3);
});

test('unsold ads stay after the third result and a paid spotlight stays above', () => {
  const paid = resolveDirectorySpotlight({ town: 'Elgin', category: 'home-repair' }, '2026-11-23', slots);
  assert.equal(paid?.id, 'spotlight-hvac-elgin');
  const cards = Array.from({ length: 4 }, (_, index) => ({ id: String(index), badges: [] as string[] }));
  const withPaid = composeDirectoryFeed(cards, { town: 'Elgin', category: 'home-repair' }, '2026-11-23', slots);
  assert.ok(withPaid.slice(0, 3).every((item) => item.kind === 'card'));
  assert.ok(withPaid.every((item) => item.kind === 'card' || item.ad.id !== 'house-spotlight'));
  const featured = composeDirectoryFeed([{ id: 'pin', badges: ['Featured'] }, ...cards.slice(1)], {}, '2026-11-23', []);
  assert.equal(featured[0].kind, 'card');
  if (featured[0].kind === 'card') assert.deepEqual(featured[0].card.badges, ['Featured']);
  assert.ok(featured.every((item) => item.kind === 'card' || item.ad.id !== 'house-featured'));
});

const keywordCases: [string, string][] = [
  ['String Prairie Heating & Air', 'hvac'],
  ['String Prairie Heating & Air', 'ac repair'],
  ['String Prairie Heating & Air', 'heating'],
  ['String Prairie Heating & Air', 'furnace'],
  ['String Prairie Heating & Air', 'hvac smithville'],
  ['Barron Homes', 'home builder'],
  ['Barron Homes', 'custom homes'],
  ['Barron Homes', 'builder'],
  ['Barron Homes', 'contractor'],
  ['Barron Homes', 'home builder bastrop'],
  ['Barefoot Flower Farms', 'florist'],
  ['Barefoot Flower Farms', 'flowers'],
  ['Barefoot Flower Farms', 'nursery'],
  ['Barefoot Flower Farms', 'wedding flowers'],
  ['Barefoot Flower Farms', 'florist bastrop'],
  ['Lost Pines Toyota', 'car dealer'],
  ['Lost Pines Toyota', 'toyota'],
  ['Lost Pines Toyota', 'used cars'],
  ['Lost Pines Toyota', 'auto repair'],
  ['Lost Pines Toyota', 'car dealer elgin'],
  ['RosaTex Landscaping', 'landscaping'],
  ['RosaTex Landscaping', 'lawn care'],
  ['RosaTex Landscaping', 'mowing'],
  ['RosaTex Landscaping', 'tree trimming'],
  ['RosaTex Landscaping', 'landscaping bastrop'],
  ['602 Brewing Company', 'brewery'],
  ['602 Brewing Company', 'burgers'],
  ['602 Brewing Company', 'restaurant'],
  ['602 Brewing Company', 'beer'],
  ['602 Brewing Company', 'restaurants bastrop'],
  ['Mr. Brew Coffee', 'coffee'],
  ['Mr. Brew Coffee', 'coffee shop'],
  ['Mr. Brew Coffee', 'matcha'],
  ['Mr. Brew Coffee', 'cold brew'],
  ['Mr. Brew Coffee', 'coffee bastrop'],
  ['Bastrop Mobile', 'mobile mechanic'],
  ['Bastrop Mobile', 'mobile repair'],
  ['Bastrop Mobile', 'roadside service'],
  ['Bastrop Mobile', 'brakes'],
  ['Bastrop Mobile', 'mechanic'],
];

test('advertiser keywords pin the partner and guards pin nobody', () => {
  const rows = directoryEntries.map((entry) => entryToIndexRow(entry, '2026-11-23'));
  const blank = { town: '', category: '', sub: '', sort: '' as const, wide: false };
  for (const [name, query] of keywordCases) {
    const found = filterDirectoryRows(rows, { ...blank, q: query });
    const pins = directoryAdvertiserPins(rows, found.matches, found.units, found.text, found.town, '2026-11-23');
    assert.ok(pins.some((row) => row.n === name), `${query} should pin ${name}`);
    assert.ok(found.matches.slice(0, pins.length).some((row) => row.n === name), `${query} should lead with ${name}`);
  }
  for (const query of ['plumber', 'dentist', 'tacos', 'vet', 'church', 'bank', 'pizza']) {
    const found = filterDirectoryRows(rows, { ...blank, q: query });
    const pins = directoryAdvertiserPins(rows, found.matches, found.units, found.text, found.town, '2026-11-23');
    assert.equal(pins.length, 0, `${query} pinned ${pins.map((row) => row.n).join(', ')}`);
  }
  const builders = filterDirectoryRows(rows, { ...blank, category: 'builders' });
  assert.equal(builders.matches[0]?.n, 'Barron Homes');
  const buildersAz = filterDirectoryRows(rows, { ...blank, category: 'builders', sort: 'az' });
  assert.equal(buildersAz.matches[0]?.n, 'Barron Homes');
  const smithville = filterDirectoryRows(rows, { ...blank, q: 'hvac smithville' });
  assert.equal(smithville.matches[0]?.n, 'String Prairie Heating & Air');
  assert.equal(toDirectoryCard(smithville.matches[0], new Date('2026-11-23T18:00:00Z'), smithville.town).placeLabel, 'Serves Smithville');
  const hvacSlot = {
    id: 'hvac-elgin',
    kind: 'spotlight' as const,
    name: 'String Prairie Heating & Air',
    line: 'Heating & AC in Elgin',
    href: '/StringPrairieHeatingandAir',
    concepts: ['hvac'],
    towns: ['Elgin'],
    start: '2026-11-01',
    end: '2026-12-31',
  };
  assert.equal(pickDirectorySlot('spotlight', directoryAdContext('ac repair elgin', '', ''), '2026-11-23', [hvacSlot])?.id, 'hvac-elgin');
  assert.equal(pickDirectorySlot('spotlight', directoryAdContext('plumber elgin', '', ''), '2026-11-23', [hvacSlot]), null);
  const elgin = filterDirectoryRows(rows, { ...blank, q: 'ac repair elgin' });
  const dropped = directoryAdvertiserPins(rows, elgin.matches, elgin.units, elgin.text, elgin.town, '2026-11-23', { slots: [hvacSlot] });
  assert.ok(dropped.every((row) => row.n !== 'String Prairie Heating & Air'));
});

test('nearest sorts by distance and does not pin', () => {
  const rows = directoryEntries.map((entry) => entryToIndexRow(entry, '2026-11-23'));
  rows.push({
    id: 'elgin-air',
    n: 'Elgin Air',
    c: 'Heating and air',
    t: 'Elgin',
    h: '/elgin-air',
    lat: 30.3499,
    lng: -97.3705,
    r: 3,
  });
  const blank = { q: 'hvac', town: '', category: '', sub: '', sort: 'near' as const, wide: false };
  const bastrop = filterDirectoryRows(rows, blank, { lat: 30.1105, lng: -97.3153 });
  const elgin = filterDirectoryRows(rows, blank, { lat: 30.3499, lng: -97.3705 });
  assert.notEqual(bastrop.matches[0]?.n, 'String Prairie Heating & Air');
  assert.notEqual(bastrop.matches[0]?.n, 'Elgin Air');
  assert.equal(elgin.matches[0]?.n, 'Elgin Air');
  const ordered = bastrop.matches;
  const firstMissing = ordered.findIndex((row) => typeof row.lat !== 'number');
  if (firstMissing >= 0) assert.ok(ordered.slice(firstMissing).every((row) => typeof row.lat !== 'number'));
  assert.equal(directoryAdvertiserPins(rows, bastrop.matches, bastrop.units, bastrop.text, bastrop.town, '2026-11-23', { sort: 'near' }).length, 0);
  const untitled = directoryAdContext('custom homes', '', '');
  assert.equal(untitled.category, 'builders');
  assert.equal(houseDirectoryPromo('spotlight', untitled).title, 'Builders');
  assert.equal(houseDirectoryPromo('spotlight', directoryAdContext('wedding flowers', '', '')).title, 'Florists');
  assert.equal(houseDirectoryPromo('spotlight', directoryAdContext('florist', '', '')).title, 'Florists');
  assert.equal(houseDirectoryPromo('spotlight', directoryAdContext('flowers', '', '')).title, 'Florists');
  assert.equal(houseDirectoryPromo('spotlight', directoryAdContext('hvac', '', '')).title, 'Home Repair');
  assert.notEqual(houseDirectoryPromo('spotlight', directoryAdContext('photographer', '', '')).title, 'Business');
  assert.notEqual(houseDirectoryPromo('spotlight', directoryAdContext('wedding', '', '')).title, 'Things to Do');
});

test('a file match can feature a partner before the D1 column exists', () => {
  const entry = { id: 'partner:StringPrairieHeatingandAir', name: 'String Prairie Heating & Air', href: '/StringPrairieHeatingandAir', tier: '' };
  assert.equal(listingIsFeatured(entry, '2026-11-23'), false);
  assert.equal(listingIsFeatured({ ...entry, tier: 'featured' }, '2026-11-23'), true);
  assert.equal(listingIsFeatured({ ...entry, tier: 'charter' }, '2026-11-23'), true);
  const charterCard = toDirectoryCard({
    id: 'bizcharter',
    n: 'Ada Plumbing',
    c: 'Plumber',
    h: '/ada-plumbing',
    t: 'Bastrop',
    p: 'Bastrop',
    b: 'Charter Member',
    r: 0,
  });
  assert.deepEqual(charterCard.badges, ['Charter Member']);
  assert.equal(
    listingIsFeatured(entry, '2026-11-23', [{ match: 'StringPrairieHeatingandAir', start: '2026-11-01', end: '2026-12-31' }]),
    true,
  );
  assert.equal(
    listingIsFeatured(entry, '2026-01-01', [{ match: 'StringPrairieHeatingandAir', start: '2026-11-01', end: '2026-12-31' }]),
    false,
  );
});

test('the partner sales page and the advertise slot use the $499 checkout', () => {
  assert.equal(partnerOfferPrice, 499);
  assert.equal(money(partnerOfferPrice / 12), '$41.58');
  assert.equal(money(standaloneTotal), '$1,638.40');
  assert.equal(money(partnerOfferSavings), '$1,139.40');
  assert.equal(partnerOfferCta, 'https://buy.stripe.com/fZudR29LQ5KL6a11pQ7kc04');
  assert.equal(partnerOfferCtaLabel, 'Get your Partner Page for $499/year');
  assert.equal(partnerOfferInquiry, '/advertise?product=partner#partner-page');
  assert.ok(partnerOfferDescription.length >= 50 && partnerOfferDescription.length <= 160);
  assert.ok(`${partnerOfferTitle} · ${siteName}`.length <= 65);

  const pages = insertPartnerOfferPage(
    [{ path: '/about' }, { path: '/advertise' }, { path: '/newsletter' }],
    { path: partnerOfferPath },
  );
  assert.deepEqual(pages.map((entry) => entry.path), ['/about', '/advertise', '/partner-page', '/newsletter']);
  assert.equal(insertPartnerOfferPage(pages, { path: partnerOfferPath }).length, pages.length);

  const page = readFileSync(new URL('../src/pages/partner-page.astro', import.meta.url), 'utf8');
  const advertise = readFileSync(new URL('../src/pages/advertise.astro', import.meta.url), 'utf8');
  assert.match(page, /Best Value/);
  assert.match(page, /partnerOfferCta/);
  assert.match(page, /partnerOfferInquiry/);
  assert.match(page, /partnerExampleOrder/);
  assert.match(page, /Google and Bing/);
  assert.match(page, /AI assistants/);
  assert.match(page, /AI platforms/);
  assert.match(page, /do not need a website/);
  assert.match(page, /Facebook page/);
  assert.match(page, /Contact you directly/);
  assert.match(page, /Get directions/);
  assert.match(page, /See reviews and leave a review/);
  assert.match(page, /See specials and events/);
  assert.doesNotMatch(page, /3cI14o7DG4g6ez6ekm2B20i/);
  assert.doesNotMatch(page, /partnerPagePayUrl/);
  const live = new Set(publishedPartners.map((partner) => partner.vanity));
  assert.equal(partnerExampleOrder.length, 8);
  for (const vanity of partnerExampleOrder) {
    assert.ok(live.has(vanity), `${vanity} is not a published partner`);
    assert.ok(partnerExampleNotes[vanity].length > 20);
  }
  assert.match(advertise, /href=\{partnerPagePayUrl\}/);
  assert.match(advertise, /Pay \{money\(product\.price \?\? 499\)\}\/year/);
  assert.doesNotMatch(advertise, /product\.price \?\? 199/);
  assert.match(advertise, /id="partner-page"/);
  assert.match(advertise, /href=\{partnerOfferPath\}/);
  assert.match(advertise, /See Partner Page details/);
  assert.match(advertise, /partner-page-showcase\.webp/);
  assert.match(advertise, /href="\/stringprairie"/);
  assert.doesNotMatch(advertise, /prefers-color-scheme/);
});
