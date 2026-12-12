import { activeSlideIndex, slideImageNeedsPrime } from './sponsorCarousel';

type AdsWindow = Window & { __bastropiaAds?: Set<string>; __bpSponsor?: boolean };

type Control = {
  index: number;
  timer: number;
  show: (next: number) => void;
  stop: () => void;
  start: () => void;
};

const controls = new WeakMap<HTMLElement, Control>();
const roots = new Set<HTMLElement>();

function adsSeen() {
  const view = window as AdsWindow;
  if (!view.__bastropiaAds) view.__bastropiaAds = new Set();
  return view.__bastropiaAds;
}

function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function ping(placement: string, id: string | null) {
  const seen = adsSeen();
  const key = `${id ?? ''}|${placement}`;
  if (!id || seen.has(key)) return;
  seen.add(key);
  const body = new URLSearchParams({ id, placement });
  if (navigator.sendBeacon) navigator.sendBeacon('/api/ad-stat', body);
  else void fetch('/api/ad-stat', { method: 'POST', body, keepalive: true });
}

function primeImage(img: HTMLImageElement) {
  const state = { complete: img.complete, naturalWidth: img.naturalWidth, loading: img.loading };
  if (!slideImageNeedsPrime(state)) return;
  img.loading = 'eager';
  img.fetchPriority = 'high';
  if (img.complete && img.naturalWidth > 0) return;
  if (img.dataset.primed === '1') return;
  img.dataset.primed = '1';
  const src = img.getAttribute('src');
  if (!src) return;
  // A lazy image that started inside a non-visible slide will not fetch until src is set again.
  img.removeAttribute('src');
  img.setAttribute('src', src);
}

function bindSponsor(root: HTMLElement) {
  if (root.dataset.sponsorBound === '1') return;
  const frame = root.querySelector<HTMLElement>('[data-sponsor-frame]');
  if (!frame) return;
  const slides = [...frame.querySelectorAll<HTMLElement>('[data-slide]')];
  const dots = [...root.querySelectorAll<HTMLButtonElement>('[data-sponsor-dot]')];
  if (!slides.length) return;
  root.dataset.sponsorBound = '1';
  roots.add(root);

  const placement = root.getAttribute('data-placement') || '';
  const control: Control = {
    index: slides.findIndex((slide) => slide.classList.contains('is-on')),
    timer: 0,
    show: () => {},
    stop: () => {},
    start: () => {},
  };
  if (control.index < 0) control.index = 0;
  controls.set(root, control);

  frame.addEventListener(
    'error',
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLImageElement)) return;
      target.closest('[data-slide]')?.classList.add('is-broken');
    },
    true,
  );

  const commit = (index: number) => {
    slides.forEach((slide, slideIndex) => {
      const on = slideIndex === index;
      slide.classList.toggle('is-on', on);
      slide.setAttribute('aria-hidden', on ? 'false' : 'true');
      if (on) slide.removeAttribute('tabindex');
      else slide.tabIndex = -1;
    });
    let resolved = index;
    if (slides.filter((slide) => slide.classList.contains('is-on')).length !== 1) {
      slides.forEach((slide, slideIndex) => {
        const on = slideIndex === 0;
        slide.classList.toggle('is-on', on);
        slide.setAttribute('aria-hidden', on ? 'false' : 'true');
        if (on) slide.removeAttribute('tabindex');
        else slide.tabIndex = -1;
      });
      resolved = 0;
    }
    const current = slides[resolved];
    const img = current?.querySelector('img');
    if (img instanceof HTMLImageElement) primeImage(img);
    dots.forEach((dot, dotIndex) => {
      if (dotIndex === resolved) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
    if (dots.length > 0 && !dots.some((dot) => dot.getAttribute('aria-current') === 'true')) {
      dots[0]?.setAttribute('aria-current', 'true');
    }
    control.index = resolved;
    if (current) ping(placement, current.getAttribute('data-ad-id'));
  };

  const show = (next: number) => {
    commit(activeSlideIndex(slides.length, next));
  };

  const stop = () => {
    window.clearInterval(control.timer);
    control.timer = 0;
  };
  const start = () => {
    stop();
    if (reducedMotion() || slides.length < 2 || document.hidden) return;
    control.timer = window.setInterval(() => show(control.index + 1), 6000);
  };
  control.show = show;
  control.stop = stop;
  control.start = start;

  root.querySelector('[data-sponsor-prev]')?.addEventListener('click', () => {
    show(control.index - 1);
    start();
  });
  root.querySelector('[data-sponsor-next]')?.addEventListener('click', () => {
    show(control.index + 1);
    start();
  });
  dots.forEach((dot, dotIndex) => {
    dot.addEventListener('click', () => {
      show(dotIndex);
      start();
    });
  });
  root.addEventListener('pointerenter', stop);
  root.addEventListener('pointerleave', start);
  root.addEventListener('focusin', stop);
  root.addEventListener('focusout', (event) => {
    const next = event.relatedTarget;
    if (!(next instanceof Node) || !root.contains(next)) start();
  });

  let touchX = 0;
  frame.addEventListener(
    'touchstart',
    (event) => {
      touchX = event.changedTouches[0]?.clientX ?? 0;
    },
    { passive: true },
  );
  frame.addEventListener(
    'touchend',
    (event) => {
      const end = event.changedTouches[0]?.clientX ?? touchX;
      const delta = end - touchX;
      if (Math.abs(delta) < 40) return;
      show(control.index + (delta < 0 ? 1 : -1));
      start();
    },
    { passive: true },
  );

  show(slides.length > 1 ? Math.floor(Math.random() * slides.length) : 0);
  start();
}

function onVisibility() {
  for (const root of roots) {
    const control = controls.get(root);
    if (!control || !root.isConnected) continue;
    if (document.hidden) control.stop();
    else control.start();
  }
}

/**
 * ClientRouter runs an inline script once, then skips the same text on later
 * pages. The old rotator lived in that script and left every slide hidden.
 * This listener stays on the document and binds each new banner.
 */
export function installSponsorBanners() {
  const view = window as AdsWindow;
  if (view.__bpSponsor) {
    bootSponsorBanners();
    return;
  }
  view.__bpSponsor = true;
  document.addEventListener('astro:page-load', bootSponsorBanners);
  document.addEventListener('astro:before-swap', stopSponsorBanners);
  document.addEventListener('visibilitychange', onVisibility);
  bootSponsorBanners();
}

export function bootSponsorBanners() {
  for (const root of [...roots]) {
    if (!root.isConnected) {
      controls.get(root)?.stop();
      roots.delete(root);
    }
  }
  document.querySelectorAll<HTMLElement>('[data-sponsor]').forEach((root) => {
    if (!root.querySelector('[data-slide]')) return;
    if (root.dataset.sponsorBound === '1') {
      const control = controls.get(root);
      if (!root.querySelector('.home-banner-slide.is-on')) control?.show(0);
      control?.start();
      return;
    }
    bindSponsor(root);
  });
}

export function stopSponsorBanners() {
  for (const root of roots) controls.get(root)?.stop();
}
