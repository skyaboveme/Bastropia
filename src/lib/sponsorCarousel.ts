declare global {
  interface Window {
    __bastropiaAds?: Set<string>;
  }
}

interface SponsorState {
  timer: number;
  onVisibility: () => void;
}

const states = new WeakMap<HTMLElement, SponsorState>();

function viewOf(doc: Document) {
  return doc.defaultView ?? window;
}

export function stopSponsors(doc: Document = document) {
  const view = viewOf(doc);
  doc.querySelectorAll<HTMLElement>('[data-sponsor][data-ready="1"]').forEach((root) => {
    const state = states.get(root);
    if (!state) return;
    view.clearInterval(state.timer);
    state.timer = 0;
    doc.removeEventListener('visibilitychange', state.onVisibility);
  });
}

export function bootSponsors(doc: Document = document) {
  const view = viewOf(doc);
  const seen = (view.__bastropiaAds = view.__bastropiaAds || new Set<string>());
  const motion = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
  doc.querySelectorAll<HTMLElement>('[data-sponsor]').forEach((root) => {
    if (root.dataset.ready === '1') return;
    const frame = root.querySelector<HTMLElement>('[data-sponsor-frame]');
    const slides = [...root.querySelectorAll<HTMLElement>('[data-slide]')];
    if (!frame || slides.length === 0) return;
    root.dataset.ready = '1';
    const placement = root.getAttribute('data-placement') || '';
    const dots = [...root.querySelectorAll<HTMLElement>('[data-sponsor-dot]')];
    const state: SponsorState = { timer: 0, onVisibility: () => {} };
    states.set(root, state);
    let index = 0;

    const ping = (id: string | null) => {
      const key = `${id}|${placement}`;
      if (!id || seen.has(key)) return;
      seen.add(key);
      const body = new URLSearchParams({ id, placement });
      if (view.navigator.sendBeacon) view.navigator.sendBeacon('/api/ad-stat', body);
      else void view.fetch('/api/ad-stat', { method: 'POST', body, keepalive: true });
    };

    const show = (next: number) => {
      index = (next + slides.length) % slides.length;
      slides.forEach((slide, slideIndex) => {
        const on = slideIndex === index;
        slide.classList.toggle('is-on', on);
        slide.hidden = !on;
        if (on) ping(slide.getAttribute('data-ad-id'));
      });
      dots.forEach((dot, dotIndex) => {
        if (dotIndex === index) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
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

    root.querySelector<HTMLElement>('[data-sponsor-prev]')?.addEventListener('click', () => {
      show(index - 1);
      start();
    });
    root.querySelector<HTMLElement>('[data-sponsor-next]')?.addEventListener('click', () => {
      show(index + 1);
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
    root.addEventListener('focusout', start);
    state.onVisibility = () => {
      if (doc.hidden) stop();
      else start();
    };
    doc.addEventListener('visibilitychange', state.onVisibility);
    let touchX = 0;
    frame.addEventListener('touchstart', (event) => {
      touchX = event.changedTouches[0]?.clientX ?? 0;
    }, { passive: true });
    frame.addEventListener('touchend', (event) => {
      const end = event.changedTouches[0]?.clientX ?? touchX;
      const delta = end - touchX;
      if (Math.abs(delta) < 40) return;
      show(index + (delta < 0 ? 1 : -1));
      start();
    }, { passive: true });
    show(Math.floor(Math.random() * slides.length));
    start();
  });
}
