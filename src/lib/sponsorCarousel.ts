import { impressionKey, isSponsorBot, sponsorImpressionMs, sponsorName } from './sponsorMetrics.ts';

declare global {
  interface Window {
    __bastropiaAds?: Set<string>;
    gtag?: (...args: unknown[]) => void;
  }
}

interface SponsorState {
  timer: number;
  dwell: number;
  inView: boolean;
  onVisibility: () => void;
  observer?: { disconnect: () => void };
  stopListeners: () => void;
  show?: (next: number) => void;
}

let separatingSlots = false;

function activeAdId(root: HTMLElement) {
  const slides = [...root.querySelectorAll<HTMLElement>('[data-slide]')];
  const on = slides.find((slide) => slide.classList.contains('is-on'));
  return on?.getAttribute('data-ad-id') || '';
}

function separateSquareSlots(doc: Document) {
  if (separatingSlots) return;
  separatingSlots = true;
  try {
    doc.querySelectorAll<HTMLElement>('[data-square-slot][data-ready="1"]').forEach((root) => {
      const state = states.get(root);
      if (!state?.show) return;
      const slides = [...root.querySelectorAll<HTMLElement>('[data-slide]')];
      if (slides.length < 2) return;
      const taken = new Set<string>();
      doc.querySelectorAll<HTMLElement>('[data-sponsor]').forEach((other) => {
        if (other === root) return;
        const id = activeAdId(other);
        if (id) taken.add(id);
      });
      let index = Math.max(0, slides.findIndex((slide) => slide.classList.contains('is-on')));
      let guard = 0;
      while (taken.has(slides[index]?.getAttribute('data-ad-id') || '') && guard < slides.length) {
        index = (index + 1) % slides.length;
        guard += 1;
      }
      if (!slides[index]?.classList.contains('is-on')) state.show(index);
    });
  } finally {
    separatingSlots = false;
  }
}

const states = new WeakMap<HTMLElement, SponsorState>();
const phoneQuery = '(max-width: 640px)';

function viewOf(doc: Document) {
  return doc.defaultView ?? window;
}

function saveDataOn(view: Window) {
  const connection = (view.navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(connection?.saveData);
}

function reducedMotion(view: Window) {
  return view.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function videoOf(slide: HTMLElement) {
  return slide.querySelector('video');
}

function releaseVideo(slide: HTMLElement) {
  const video = videoOf(slide);
  if (!video) return;
  if (typeof video.pause === 'function') video.pause();
  video.classList.toggle('is-playing', false);
  if (!video.dataset.loaded) return;
  video.removeAttribute('src');
  video.querySelectorAll('source').forEach((source) => source.remove());
  delete video.dataset.loaded;
  if (typeof video.load === 'function') video.load();
}

function armVideo(slide: HTMLElement, view: Window) {
  const video = videoOf(slide);
  if (!video || slide.dataset.videoOff === '1') return;
  if (reducedMotion(view) || saveDataOn(view)) return;
  const hasMobile = Boolean(slide.getAttribute('data-mobile-mp4') || slide.getAttribute('data-mobile-webm'));
  const mobile = hasMobile && (slide.getAttribute('data-cut') === 'square' || view.matchMedia(phoneQuery).matches);
  const mp4 = slide.getAttribute(mobile ? 'data-mobile-mp4' : 'data-desktop-mp4');
  const webm = slide.getAttribute(mobile ? 'data-mobile-webm' : 'data-desktop-webm');
  const poster = slide.getAttribute(mobile ? 'data-mobile-poster' : 'data-desktop-poster');
  if (!mp4 && !webm) return;
  const creator = view.document?.createElement;
  if (typeof creator !== 'function') return;
  const key = `${mobile ? 'm' : 'd'}|${mp4 || ''}|${webm || ''}`;
  if (poster) video.poster = poster;
  video.muted = true;
  video.defaultMuted = true;
  if (video.dataset.loaded !== key) {
    if (typeof video.pause === 'function') video.pause();
    video.classList.toggle('is-playing', false);
    video.querySelectorAll('source').forEach((source) => source.remove());
    video.removeAttribute('src');
    if (webm) {
      const source = creator.call(view.document, 'source');
      source.src = webm;
      source.type = 'video/webm';
      video.append(source);
    }
    if (mp4) {
      const source = creator.call(view.document, 'source');
      source.src = mp4;
      source.type = 'video/mp4';
      video.append(source);
    }
    video.preload = 'none';
    video.dataset.loaded = key;
    if (typeof video.load === 'function') video.load();
  }
  if (video.dataset.hooked !== '1') {
    video.dataset.hooked = '1';
    video.addEventListener('playing', () => video.classList.toggle('is-playing', true));
    video.addEventListener('error', () => {
      slide.dataset.videoOff = '1';
      video.classList.toggle('is-playing', false);
      if (typeof video.pause === 'function') video.pause();
    });
  }
  const pending = typeof video.play === 'function' ? video.play() : undefined;
  pending?.then?.(() => {
    if (slide.dataset.videoOff === '1') return;
    video.classList.toggle('is-playing', true);
  })?.catch?.((error: unknown) => {
    const name = error && typeof error === 'object' && 'name' in error ? String((error as { name?: string }).name) : '';
    if (name === 'AbortError') return;
    slide.dataset.videoOff = '1';
    video.classList.toggle('is-playing', false);
  });
}

export function stopSponsors(doc: Document = document) {
  const view = viewOf(doc);
  doc.querySelectorAll<HTMLElement>('[data-sponsor][data-ready="1"]').forEach((root) => {
    const state = states.get(root);
    if (!state) return;
    view.clearInterval(state.timer);
    state.timer = 0;
    if (state.dwell) {
      if (typeof view.clearTimeout === 'function') view.clearTimeout(state.dwell);
      else clearTimeout(state.dwell);
      state.dwell = 0;
    }
    state.stopListeners();
    state.observer?.disconnect();
    doc.removeEventListener('visibilitychange', state.onVisibility);
    root.querySelectorAll<HTMLElement>('[data-slide]').forEach((slide) => releaseVideo(slide));
    delete root.dataset.ready;
  });
}

export function bootSponsors(doc: Document = document) {
  const view = viewOf(doc);
  const seen = (view.__bastropiaAds = view.__bastropiaAds || new Set<string>());
  const motion = reducedMotion(view);
  doc.querySelectorAll<HTMLElement>('[data-sponsor]').forEach((root) => {
    if (root.dataset.ready === '1') return;
    const frame = root.querySelector<HTMLElement>('[data-sponsor-frame]');
    const slides = [...root.querySelectorAll<HTMLElement>('[data-slide]')];
    if (!frame || slides.length === 0) return;
    root.dataset.ready = '1';
    const placement = root.getAttribute('data-placement') || '';
    const dots = [...root.querySelectorAll<HTMLElement>('[data-sponsor-dot]')];
    const state: SponsorState = {
      timer: 0,
      dwell: 0,
      inView: typeof view.IntersectionObserver !== 'function',
      onVisibility: () => {},
      stopListeners: () => {},
    };
    states.set(root, state);
    let index = Math.max(0, slides.findIndex((slide) => slide.classList.contains('is-on')));
    if (index < 0) index = 0;
    if (root.dataset.picked !== '1' && slides.length > 1) {
      index = Math.floor(Math.random() * slides.length);
    }
    root.dataset.picked = '1';
    const listeners: Array<[EventTarget, string, EventListener]> = [];
    const listen = (target: EventTarget, type: string, fn: EventListener, options?: AddEventListenerOptions) => {
      target.addEventListener(type, fn, options);
      listeners.push([target, type, fn]);
    };
    state.stopListeners = () => {
      for (const [target, type, fn] of listeners) target.removeEventListener(type, fn);
      listeners.length = 0;
    };

    const path = view.location?.pathname || '/';
    const ua = view.navigator.userAgent || '';
    const skipBot = Boolean((view.navigator as Navigator & { webdriver?: boolean }).webdriver) || (ua ? isSponsorBot(ua) : false);
    const later = (fn: () => void, ms: number) => {
      if (typeof view.setTimeout === 'function') return view.setTimeout(fn, ms);
      return setTimeout(fn, ms) as unknown as number;
    };
    const cancelLater = (id: number) => {
      if (!id) return;
      if (typeof view.clearTimeout === 'function') view.clearTimeout(id);
      else clearTimeout(id);
    };

    const send = (slide: HTMLElement, kind: 'impressions' | 'clicks') => {
      const id = slide.getAttribute('data-ad-id');
      if (!id || !placement || skipBot) return;
      const name = sponsorName(slide.getAttribute('data-ad-name') || slide.querySelector('img')?.getAttribute('alt') || id);
      const body = new URLSearchParams({ id, name, placement, path, kind });
      if (view.navigator.sendBeacon) view.navigator.sendBeacon('/api/ad-stat', body);
      else void view.fetch('/api/ad-stat', { method: 'POST', body, keepalive: true });
      if (typeof view.gtag === 'function') {
        view.gtag('event', kind === 'clicks' ? 'sponsor_click' : 'sponsor_impression', {
          sponsor: name || id,
          sponsor_id: id,
          placement,
          page_path: path,
        });
      }
    };

    const ping = (slide: HTMLElement) => {
      const id = slide.getAttribute('data-ad-id');
      const key = impressionKey(id || '', placement, path);
      if (!id || seen.has(key)) return;
      seen.add(key);
      send(slide, 'impressions');
    };

    const clearDwell = () => {
      cancelLater(state.dwell);
      state.dwell = 0;
    };

    const armImpression = () => {
      clearDwell();
      const slide = slides[index];
      if (!slide || !placement || skipBot) return;
      if (!state.inView || doc.hidden) return;
      const id = slide.getAttribute('data-ad-id');
      if (!id || seen.has(impressionKey(id, placement, path))) return;
      state.dwell = later(() => {
        state.dwell = 0;
        if (!state.inView || doc.hidden) return;
        if (slides[index] !== slide) return;
        ping(slide);
      }, sponsorImpressionMs);
    };

    const syncVideos = () => {
      const live = state.inView && !doc.hidden && !motion && !saveDataOn(view);
      slides.forEach((slide, slideIndex) => {
        if (live && slideIndex === index) armVideo(slide, view);
        else releaseVideo(slide);
      });
    };

    const show = (next: number) => {
      if (!slides.length) return;
      index = (next + slides.length) % slides.length;
      slides.forEach((slide, slideIndex) => {
        const on = slideIndex === index;
        slide.classList.toggle('is-on', on);
        slide.hidden = false;
        if (on) slide.removeAttribute('aria-hidden');
        else slide.setAttribute('aria-hidden', 'true');
        if (on) {
          const img = slide.querySelector('img');
          if (img) img.loading = 'eager';
        }
      });
      armImpression();
      dots.forEach((dot, dotIndex) => {
        if (dotIndex === index) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
      syncVideos();
      separateSquareSlots(doc);
    };
    state.show = show;

    const stop = () => {
      view.clearInterval(state.timer);
      state.timer = 0;
    };
    const start = () => {
      stop();
      if (motion || slides.length < 2) return;
      state.timer = view.setInterval(() => show(index + 1), 6000);
    };

    dots.forEach((dot, dotIndex) => {
      listen(dot, 'click', () => {
        show(dotIndex);
        start();
      });
    });
    slides.forEach((slide) => {
      listen(slide, 'click', () => send(slide, 'clicks'));
    });
    listen(root, 'pointerenter', stop);
    listen(root, 'pointerleave', start);
    listen(root, 'focusin', stop);
    listen(root, 'focusout', start);
    state.onVisibility = () => {
      if (doc.hidden) {
        stop();
        clearDwell();
        slides.forEach((slide) => releaseVideo(slide));
      } else {
        start();
        syncVideos();
        armImpression();
      }
    };
    listen(doc, 'visibilitychange', state.onVisibility);
    let touchX = 0;
    listen(frame, 'touchstart', (event) => {
      const touch = event as TouchEvent;
      touchX = touch.changedTouches?.[0]?.clientX ?? 0;
    }, { passive: true });
    listen(frame, 'touchend', (event) => {
      const touch = event as TouchEvent;
      const end = touch.changedTouches?.[0]?.clientX ?? touchX;
      const delta = end - touchX;
      if (Math.abs(delta) < 40) return;
      show(index + (delta < 0 ? 1 : -1));
      start();
    }, { passive: true });
    const mobileQuery = view.matchMedia(phoneQuery);
    if (typeof mobileQuery.addEventListener === 'function') {
      const onBreakpoint = () => syncVideos();
      listen(mobileQuery, 'change', onBreakpoint);
    }
    if (typeof view.IntersectionObserver === 'function') {
      const observer = new view.IntersectionObserver((entries) => {
        state.inView = entries.some((entry) => entry.isIntersecting);
        syncVideos();
        if (state.inView) armImpression();
        else clearDwell();
      }, { threshold: 0.25 });
      observer.observe(root);
      state.observer = observer;
    }
    show(index);
    start();
  });
  separateSquareSlots(doc);
}
