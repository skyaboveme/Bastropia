import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { bootCountyMap, stopCountyMap } from './countyMap.ts';
import { bootSponsors, stopSponsors } from './sponsorCarousel.ts';

class El {
  id = '';
  hidden = false;
  isConnected = true;
  rel = '';
  href = '';
  src = '';
  async = false;
  parent: El | null = null;
  kids: El[] = [];
  texts: string[] = [];
  attrs: Record<string, string> = {};
  listeners = new Map<string, Array<(event?: { changedTouches?: { clientX: number }[] }) => void>>();
  classNames = new Set<string>();
  classList = {
    toggle: (token: string, force?: boolean) => {
      const on = force ?? !this.classNames.has(token);
      if (on) this.classNames.add(token);
      else this.classNames.delete(token);
      return on;
    },
    contains: (token: string) => this.classNames.has(token),
  };
  dataset: Record<string, string | undefined> = new Proxy({} as Record<string, string | undefined>, {
    set: (target, key, value) => {
      if (typeof key !== 'string') return false;
      target[key] = String(value);
      this.attrs[`data-${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`] = String(value);
      return true;
    },
    deleteProperty: (target, key) => {
      if (typeof key === 'string') {
        delete target[key];
        delete this.attrs[`data-${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`];
      }
      return true;
    },
    get: (target, key) => (typeof key === 'string' ? target[key] : undefined),
  });
  private literal = '';

  get textContent() {
    if (this.texts.length || this.kids.length) {
      return `${this.texts.join('')}${this.kids.map((kid) => kid.textContent).join('')}`;
    }
    return this.literal;
  }

  set textContent(value: string) {
    this.literal = value;
    this.texts = [];
    this.kids = [];
  }

  setAttribute(name: string, value: string) {
    this.attrs[name] = value;
  }

  getAttribute(name: string) {
    return this.attrs[name] ?? null;
  }

  removeAttribute(name: string) {
    delete this.attrs[name];
  }

  addEventListener(type: string, fn: (event?: { changedTouches?: { clientX: number }[] }) => void) {
    const list = this.listeners.get(type) || [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, fn: (event?: { changedTouches?: { clientX: number }[] }) => void) {
    const list = (this.listeners.get(type) || []).filter((item) => item !== fn);
    this.listeners.set(type, list);
  }

  append(...nodes: Array<El | string>) {
    this.literal = '';
    for (const node of nodes) {
      if (typeof node === 'string') this.texts.push(node);
      else {
        node.parent = this;
        this.kids.push(node);
      }
    }
  }

  replaceChildren(...nodes: Array<El | string>) {
    this.texts = [];
    this.kids = [];
    this.literal = '';
    if (nodes.length) this.append(...nodes);
  }

  appendChild(child: El) {
    this.append(child);
    return child;
  }

  querySelectorAll(selector: string) {
    const found: El[] = [];
    const walk = (node: El) => {
      for (const kid of node.kids) {
        if (matches(kid, selector)) found.push(kid);
        walk(kid);
      }
    };
    walk(this);
    return found;
  }

  querySelector(selector: string) {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  getElementById(id: string): El | null {
    if (this.id === id) return this;
    for (const kid of this.kids) {
      const found = kid.getElementById(id);
      if (found) return found;
    }
    return null;
  }
}

function matches(el: El, selector: string) {
  if (selector.startsWith('#')) return el.id === selector.slice(1);
  if (!selector.includes('[')) return el.attrs.tag === selector;
  const parts = selector.match(/\[[^\]]+\]/g) || [];
  if (!parts.length) return false;
  return parts.every((part) => {
    const body = part.slice(1, -1);
    const eq = body.indexOf('=');
    if (eq === -1) return el.attrs[body] != null;
    const name = body.slice(0, eq);
    const value = body.slice(eq + 1).replace(/^"|"$/g, '');
    return el.attrs[name] === value || (el as unknown as Record<string, string>)[name] === value;
  });
}

function sponsorDoc() {
  const doc = new El();
  const beacons: string[] = [];
  const intervals: Array<() => void> = [];
  const cleared: number[] = [];
  const view = {
    hidden: false,
    __bastropiaAds: undefined as Set<string> | undefined,
    matchMedia: () => ({ matches: false }),
    setInterval: (fn: () => void) => {
      intervals.push(fn);
      return intervals.length;
    },
    clearInterval: (id: number) => {
      cleared.push(id);
    },
    navigator: {
      sendBeacon: (_url: string, body: URLSearchParams) => {
        beacons.push(body.get('id') || '');
        return true;
      },
    },
    fetch: async () => new Response(),
  };
  const root = new El();
  root.attrs['data-sponsor'] = '';
  root.attrs['data-placement'] = 'home-banner';
  const frame = new El();
  frame.attrs['data-sponsor-frame'] = '';
  for (const id of ['barron-homes', 'barefoot-flower-farms']) {
    const slide = new El();
    slide.attrs['data-slide'] = '';
    slide.attrs['data-ad-id'] = id;
    slide.hidden = true;
    frame.append(slide);
  }
  const prev = new El();
  prev.attrs['data-sponsor-prev'] = '';
  const next = new El();
  next.attrs['data-sponsor-next'] = '';
  const dot = new El();
  dot.attrs['data-sponsor-dot'] = '';
  root.append(frame, prev, next, dot);
  doc.append(root);
  Object.assign(doc, { defaultView: view, hidden: false });
  return { doc, root, view, beacons, intervals, cleared };
}

test('bootSponsors marks a banner once, pings the visible slide, and stop clears the timer', () => {
  const random = Math.random;
  Math.random = () => 0;
  try {
    const { doc, root, beacons, intervals, cleared } = sponsorDoc();
    bootSponsors(doc as unknown as Document);
    assert.equal(root.dataset.ready, '1');
    assert.equal(root.querySelectorAll('[data-slide]')[0]?.classList.contains('is-on'), true);
    assert.equal(root.querySelectorAll('[data-slide]')[0]?.hidden, false);
    assert.deepEqual(beacons, ['barron-homes']);
    assert.equal(intervals.length, 1);
    assert.equal(doc.listeners.get('visibilitychange')?.length, 1);

    bootSponsors(doc as unknown as Document);
    assert.equal(beacons.length, 1);
    assert.equal(doc.listeners.get('visibilitychange')?.length, 1);

    stopSponsors(doc as unknown as Document);
    assert.equal(doc.listeners.get('visibilitychange')?.length, 0);
    assert.ok(cleared.includes(1));
  } finally {
    Math.random = random;
  }
});

test('bootSponsors leaves a banner that is already ready', () => {
  const { doc, root, beacons, intervals } = sponsorDoc();
  root.dataset.ready = '1';
  bootSponsors(doc as unknown as Document);
  assert.equal(beacons.length, 0);
  assert.equal(intervals.length, 0);
});

function mapDoc(options: { ready?: boolean; loading?: boolean; failScript?: boolean; leaflet?: boolean } = {}) {
  const doc = new El();
  doc.attrs.head = '';
  const head = new El();
  const mapEl = new El();
  mapEl.id = 'county-map';
  mapEl.textContent = 'The county map is loading.';
  if (options.ready) mapEl.dataset.ready = '1';
  if (options.loading) mapEl.dataset.loading = '1';
  const data = new El();
  data.id = 'county-map-data';
  data.textContent = JSON.stringify({
    county: { type: 'FeatureCollection', features: [] },
    selected: 'Bastrop',
    towns: [{ town: 'Bastrop', latitude: 30.11, longitude: -97.31, temp: 74, label: 'Clear' }],
  });
  doc.append(head, mapEl, data);
  const timeouts: Array<() => void> = [];
  const calls = { maps: 0, removed: 0 };
  const marker = {
    addTo() {
      return marker;
    },
    bindTooltip() {},
  };
  const bounds = { pad: () => bounds };
  const map = {
    setView() {},
    fitBounds() {},
    setMaxBounds() {},
    remove() {
      calls.removed += 1;
    },
  };
  const view = {
    matchMedia: () => ({ matches: false }),
    setTimeout: (fn: () => void) => {
      timeouts.push(fn);
      return timeouts.length;
    },
    clearTimeout: () => {},
    L: options.leaflet === false ? undefined : {
      map: () => {
        calls.maps += 1;
        if (options.leaflet === false) throw new Error('missing');
        return map;
      },
      tileLayer: () => ({ addTo() {} }),
      geoJSON: () => ({
        addTo() {
          return this;
        },
        getBounds: () => bounds,
      }),
      circleMarker: () => marker,
    },
  };
  if (options.leaflet === false) view.L = undefined;
  const realAppend = head.appendChild.bind(head);
  head.appendChild = (child: El) => {
    realAppend(child);
    if (options.failScript && child.src.includes('leaflet')) {
      child.listeners.get('error')?.forEach((fn) => fn());
    }
    return child;
  };
  Object.assign(doc, {
    defaultView: view,
    head,
    createElement: (tag: string) => {
      const el = new El();
      el.attrs.tag = tag;
      return el;
    },
  });
  return { doc, mapEl, timeouts, calls };
}

test('bootCountyMap draws once when Leaflet is already on the page', () => {
  const { doc, mapEl, calls } = mapDoc();
  bootCountyMap(doc as unknown as Document, 8000);
  assert.equal(mapEl.dataset.ready, '1');
  assert.equal(calls.maps, 1);
  bootCountyMap(doc as unknown as Document, 8000);
  assert.equal(calls.maps, 1);
  stopCountyMap(doc as unknown as Document);
  assert.equal(calls.removed, 1);
  assert.equal(mapEl.dataset.cancelled, '1');
});

test('bootCountyMap ignores a missing map and a map that is already ready or loading', () => {
  const missing = new El();
  Object.assign(missing, { defaultView: { setTimeout() { throw new Error('should not wait'); } } });
  assert.doesNotThrow(() => bootCountyMap(missing as unknown as Document));

  const ready = mapDoc({ ready: true });
  ready.calls.maps = 0;
  const original = (ready.doc as El & { defaultView: { L: { map: () => void } } }).defaultView.L.map;
  (ready.doc as El & { defaultView: { L: { map: () => void } } }).defaultView.L.map = () => {
    throw new Error('should not draw');
  };
  bootCountyMap(ready.doc as unknown as Document);
  (ready.doc as El & { defaultView: { L: { map: () => void } } }).defaultView.L.map = original;

  const loading = mapDoc({ loading: true });
  bootCountyMap(loading.doc as unknown as Document);
  assert.equal(loading.calls.maps, 0);
});

test('bootCountyMap reports a failed Leaflet load and an 8 second timeout', () => {
  const failed = mapDoc({ leaflet: false, failScript: true });
  bootCountyMap(failed.doc as unknown as Document, 8000);
  assert.notEqual(failed.mapEl.dataset.ready, '1');
  assert.match(failed.mapEl.textContent, /The county map did not load/);
  assert.equal((failed.mapEl.querySelector('a') as El | null)?.href, 'https://www.weather.gov/');

  const stalled = mapDoc({ leaflet: false });
  bootCountyMap(stalled.doc as unknown as Document, 8000);
  assert.match(stalled.mapEl.textContent, /The county map is loading/);
  stalled.timeouts[0]?.();
  assert.match(stalled.mapEl.textContent, /The county map did not load/);
  assert.equal((stalled.mapEl.querySelector('a') as El | null)?.href, 'https://www.weather.gov/');
});

test('a thrown draw does not mark the county map ready', () => {
  const { doc, mapEl } = mapDoc();
  const view = (doc as El & { defaultView: { L: { map: () => void } } }).defaultView;
  view.L.map = () => {
    throw new Error('container');
  };
  bootCountyMap(doc as unknown as Document, 8000);
  assert.notEqual(mapEl.dataset.ready, '1');
  assert.match(mapEl.textContent, /The county map did not load/);
});

test('the layout boots both modules and the pages no longer inline the old scripts', () => {
  const layout = readFileSync(new URL('../layouts/BaseLayout.astro', import.meta.url), 'utf8');
  const banner = readFileSync(new URL('../components/SponsorBanner.astro', import.meta.url), 'utf8');
  const weather = readFileSync(new URL('../pages/weather.astro', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../styles/global.css', import.meta.url), 'utf8');
  assert.match(layout, /bootSponsors\(document\)/);
  assert.match(layout, /astro:page-load/);
  assert.match(layout, /astro:before-swap/);
  assert.match(layout, /stopSponsors\(document\)/);
  assert.match(layout, /bootCountyMap\(\)/);
  assert.match(layout, /stopCountyMap\(\)/);
  assert.doesNotMatch(banner, /<script/);
  assert.doesNotMatch(weather, /leaflet\.js/);
  assert.match(weather, /county-map-data/);
  assert.match(weather, /leaflet\.css/);
  assert.match(css, /\.home-banner-frame:not\(:has\(\.is-on\)\) \.home-banner-slide:first-child \{ display: block !important; \}/);
  const added = readFileSync(new URL('./sponsorCarousel.ts', import.meta.url), 'utf8')
    + readFileSync(new URL('./countyMap.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(`${layout}\n${banner}\n${weather}\n${added}`, /prefers-color-scheme:\s*dark/);
});
