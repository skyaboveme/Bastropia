import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const faqList = readFileSync(new URL('../components/FaqList.astro', import.meta.url), 'utf8');
const tv = readFileSync(new URL('../pages/tv.astro', import.meta.url), 'utf8');
const weather = readFileSync(new URL('../pages/weather.astro', import.meta.url), 'utf8');
const news = readFileSync(new URL('../pages/news/[id].astro', import.meta.url), 'utf8');
const guide = readFileSync(new URL('../pages/guides/[slug].astro', import.meta.url), 'utf8');
const featured = readFileSync(new URL('../pages/featured-special.astro', import.meta.url), 'utf8');
const claim = readFileSync(new URL('../pages/claim.astro', import.meta.url), 'utf8');

test('shared FAQs are collapsed native details and keep the question text in HTML', () => {
  assert.match(faqList, /<details class="faq-item">/);
  assert.match(faqList, /<summary>\{faq\.q\}<\/summary>/);
  assert.match(faqList, /<p>\{faq\.a\}<\/p>/);
  assert.doesNotMatch(faqList, /<details[^>]*\sopen/);
  assert.doesNotMatch(faqList, /<h3>\{faq\.q\}<\/h3>/);
});

test('FAQ pages still emit FAQPage schema and use the shared list', () => {
  assert.match(tv, /FaqList faqs=\{faqs\}/);
  assert.match(tv, /faqPage\('\/tv', faqs\)/);
  assert.match(weather, /FaqList faqs=\{copy\.faqs\}/);
  assert.match(weather, /faqPage\('\/weather', copy\.faqs\)/);
  assert.match(news, /FaqList faqs=\{visibleFaqs\}/);
  assert.match(news, /faqPage\(`\/news\/\$\{story\.id\}`, faqs\)/);
  assert.match(news, /relatedStories\(/);
  assert.match(news, /RelatedStories stories=\{related\}/);
  assert.match(news, /Related stories|RelatedStories/);
  assert.match(guide, /<details class="guide-faq">/);
  assert.match(featured, /<details class="faq-item">/);
  assert.match(claim, /<details class="faq-item">/);
});
