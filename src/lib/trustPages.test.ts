import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

function read(path: string) {
  return readFileSync(new URL(path, import.meta.url), 'utf8');
}

const banned = /SI Correspondent|Super Intelligent|Agentic Egg/;

test('trust pages keep publisher, funding, contact, and policy facts', () => {
  const about = read('../pages/about.astro');
  const staff = read('../pages/staff.astro');
  const editorial = read('../pages/editorial-policy.astro');
  const corrections = read('../pages/corrections-policy.astro');
  const contact = read('../pages/contact.astro');
  const story = read('../pages/news/[id].astro');
  const footer = read('../components/Footer.astro');

  for (const [name, source] of [
    ['about', about],
    ['staff', staff],
    ['editorial', editorial],
    ['corrections', corrections],
    ['contact', contact],
    ['story', story],
  ] as const) {
    assert.doesNotMatch(source, banned, `${name} reintroduced a removed byline label`);
    if (name === 'story') assert.match(source, /summary-box/, `${name} is missing the summary block`);
    else assert.match(source, /SummaryBox/, `${name} is missing the summary block`);
  }

  assert.match(about, /Steve Gibson/);
  assert.match(about, /owner and publisher/);
  assert.match(about, /Bastrop County, Texas/);
  assert.match(about, /unbiased, factual local reporting/);
  assert.match(about, /Local advertisers and sponsors/);
  assert.match(staff, /Steve Gibson/);
  assert.match(staff, /owner and publisher/);
  assert.match(staff, /Michael Smith/);
  assert.match(editorial, /How we use technology\/AI/);
  assert.match(editorial, /AI tools assist with research and drafting/);
  assert.match(editorial, /Stories are reviewed before publishing/);
  assert.match(corrections, /newsroomEmail/);
  assert.match(corrections, /correction note/);
  assert.match(contact, /Bastropia, Rosanky, Texas 78953/);
  assert.match(contact, /\/advertise/);
  assert.match(contact, /\/submit/);
  assert.doesNotMatch(contact, /\b\d{3}[-.)]\d{3}[-.]\d{4}\b/);
  assert.match(story, /Our standards/);
  assert.match(story, /storyCorrection/);
  assert.match(footer, /href="\/about"/);
  assert.match(footer, /href="\/staff"/);
  assert.match(footer, /href="\/editorial-policy"/);
  assert.match(footer, /href="\/corrections-policy"/);
  assert.match(footer, /href="\/contact"/);
});
