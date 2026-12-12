import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { activeSlideIndex, applySlideState, slideImageNeedsPrime } from './sponsorCarousel.ts';

function hiddenSlides(count: number) {
  return Array.from({ length: count }, () => ({ on: false, hidden: true }));
}

function blankDots(count: number) {
  return Array.from({ length: count }, () => ({ current: false }));
}

test('a rotating banner always resolves to one in-range slide', () => {
  assert.equal(activeSlideIndex(6, 0), 0);
  assert.equal(activeSlideIndex(6, 5), 5);
  assert.equal(activeSlideIndex(6, 6), 0);
  assert.equal(activeSlideIndex(6, -1), 5);
  assert.equal(activeSlideIndex(6, -7), 5);
  assert.equal(activeSlideIndex(6, Number.NaN), 0);
  assert.equal(activeSlideIndex(6, Number.POSITIVE_INFINITY), 0);
  assert.equal(activeSlideIndex(0, 3), 0);
  assert.equal(activeSlideIndex(1, 4), 0);
});

test('painting slides never leaves the frame blank or every dot empty', () => {
  const slides = hiddenSlides(6);
  const dots = blankDots(6);
  assert.equal(applySlideState(slides, dots, 3), 3);
  assert.equal(slides.filter((slide) => slide.on && !slide.hidden).length, 1);
  assert.equal(dots.filter((dot) => dot.current).length, 1);
  assert.equal(slides[3]?.on, true);
  assert.equal(slides[3]?.hidden, false);
  assert.equal(dots[3]?.current, true);

  assert.equal(applySlideState(slides, dots, -1), 5);
  assert.equal(slides.filter((slide) => slide.on && !slide.hidden).length, 1);
  assert.equal(dots.filter((dot) => dot.current).length, 1);
  assert.equal(slides[5]?.on, true);

  const blank = hiddenSlides(6);
  const quiet = blankDots(6);
  assert.equal(applySlideState(blank, quiet, Number.NaN), 0);
  assert.equal(blank[0]?.on, true);
  assert.equal(blank[0]?.hidden, false);
  assert.equal(quiet[0]?.current, true);
  assert.equal(blank.filter((slide) => !slide.hidden).length, 1);
});

test('a lazy or broken banner image is primed instead of left unloaded', () => {
  assert.equal(slideImageNeedsPrime({ complete: false, naturalWidth: 0, loading: 'lazy' }), true);
  assert.equal(slideImageNeedsPrime({ complete: true, naturalWidth: 0, loading: 'eager' }), true);
  assert.equal(slideImageNeedsPrime({ complete: false, naturalWidth: 0, loading: 'eager' }), false);
  assert.equal(slideImageNeedsPrime({ complete: true, naturalWidth: 1200, loading: 'eager' }), false);
});

test('the sponsor carousel ships a visible slide and rebinds after client-side navigation', () => {
  const source = [
    readFileSync(new URL('../components/SponsorBanner.astro', import.meta.url), 'utf8'),
    readFileSync(new URL('./sponsorBannerClient.ts', import.meta.url), 'utf8'),
  ].join('\n');
  assert.doesNotMatch(source, /hidden=\{rotating/);
  assert.doesNotMatch(source, /\shidden=/);
  assert.doesNotMatch(source, /document\.currentScript/);
  assert.match(source, /'is-on': index === 0/);
  assert.match(source, /aria-current=\{index === 0 \? 'true' : undefined\}/);
  assert.match(source, /loading=\{index === 0 \? 'eager' : 'lazy'\}/);
  assert.doesNotMatch(source, /loading="lazy"/);
  assert.match(source, /home-banner-fallback/);
  assert.match(source, /installSponsorBanners/);
  assert.match(source, /astro:page-load/);
  assert.match(source, /astro:before-swap/);
});
