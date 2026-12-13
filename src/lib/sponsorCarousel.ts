declare global {
  interface Window {
    __bastropiaAds?: Set<string>;
  }
}

interface SponsorState {
  timer: number;
  inView: boolean;
  onVisibility: () => void;
  observer?: { disconnect: () => void };
  stopListeners: () => void;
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
  const mobile = view.matchMedia(phoneQuery).matches && Boolean(slide.getAttribute('data-mobile-mp4') || slide.getAttribute('data-mobile-webm'));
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
      inView: typeof view.IntersectionObserver !== 'function',
      onVisibility: () => {},
      stopListeners: () => {},
    };
    states.set(root, state);
    let index = Math.max(0, slides.findIndex((slide) => slide.classList.contains('is-on') && !slide.hidden));
    if (index < 0) index = 0;
    const listeners: Array<[EventTarget, string, EventListener]> = [];
    const listen = (target: EventTarget, type: string, fn: EventListener, options?: AddEventListenerOptions) => {
      target.addEventListener(type, fn, options);
      listeners.push([target, type, fn]);
    };
    state.stopListeners = () => {
      for (const [target, type, fn] of listeners) target.removeEventListener(type, fn);
      listeners.length = 0;
    };

    const ping = (id: string | null) => {
      const key = `${id}|${placement}`;
      if (!id || seen.has(key)) return;
      seen.add(key);
      const body = new URLSearchParams({ id, placement });
      if (view.navigator.sendBeacon) view.navigator.sendBeacon('/api/ad-stat', body);
      else void view.fetch('/api/ad-stat', { method: 'POST', body, keepalive: true });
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
        slide.hidden = !on;
        if (on && placement) ping(slide.getAttribute('data-ad-id'));
      });
      dots.forEach((dot, dotIndex) => {
        if (dotIndex === index) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
      syncVideos();
    };

    const stop = () => {
      view.clearInterval(state.timer);
      state.timer = 0;
    };
    const start = () => {
      stop();
      if (motion || slides.length < 2) return;
      state.timer = view.setInterval(() => show(index + 1), 6000);
    };

    const prev = root.querySelector<HTMLElement>('[data-sponsor-prev]');
    const nextButton = root.querySelector<HTMLElement>('[data-sponsor-next]');
    if (prev) listen(prev, 'click', () => {
      show(index - 1);
      start();
    });
    if (nextButton) listen(nextButton, 'click', () => {
      show(index + 1);
      start();
    });
    dots.forEach((dot, dotIndex) => {
      listen(dot, 'click', () => {
        show(dotIndex);
        start();
      });
    });
    listen(root, 'pointerenter', stop);
    listen(root, 'pointerleave', start);
    listen(root, 'focusin', stop);
    listen(root, 'focusout', start);
    state.onVisibility = () => {
      if (doc.hidden) {
        stop();
        slides.forEach((slide) => releaseVideo(slide));
      } else {
        start();
        syncVideos();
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
      }, { threshold: 0.25 });
      observer.observe(root);
      state.observer = observer;
    }
    show(Math.floor(Math.random() * slides.length));
    start();
  });
}
