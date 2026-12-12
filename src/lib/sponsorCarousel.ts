export type SlideState = { on: boolean; hidden: boolean };
export type DotState = { current: boolean };

/**
 * Pick a slide index that always lands inside the list.
 * A blank frame comes from an index that matches nothing: NaN, a negative
 * modulo, or a count of zero. Those all fall back to the first slide.
 */
export function activeSlideIndex(count: number, next: number): number {
  if (!Number.isFinite(count) || count < 1) return 0;
  const value = Number.isFinite(next) ? Math.trunc(next) : 0;
  return ((value % count) + count) % count;
}

/** Mark exactly one slide and one dot. Starts from an all-hidden list and still ends with one visible slide. */
export function applySlideState(slides: SlideState[], dots: DotState[], next: number): number {
  if (slides.length === 0) return 0;
  const index = activeSlideIndex(slides.length, next);
  slides.forEach((slide, slideIndex) => {
    const on = slideIndex === index;
    slide.on = on;
    slide.hidden = !on;
  });
  dots.forEach((dot, dotIndex) => {
    dot.current = dotIndex === index;
  });
  const visible = slides.filter((slide) => slide.on && !slide.hidden);
  const marked = dots.filter((dot) => dot.current);
  if (visible.length !== 1 || (dots.length > 0 && marked.length !== 1)) {
    slides.forEach((slide, slideIndex) => {
      slide.on = slideIndex === 0;
      slide.hidden = slideIndex !== 0;
    });
    dots.forEach((dot, dotIndex) => {
      dot.current = dotIndex === 0;
    });
    return 0;
  }
  return index;
}

/**
 * Lazy images that were painted inside a non-visible slide often never start.
 * A finished image with no pixels is broken. An eager image that is still
 * loading should be left alone.
 */
export function slideImageNeedsPrime(image: { complete: boolean; naturalWidth: number; loading: string }): boolean {
  if (image.loading === 'lazy') return true;
  return image.complete && image.naturalWidth === 0;
}
