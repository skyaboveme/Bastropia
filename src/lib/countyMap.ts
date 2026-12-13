declare global {
  interface Window {
    L?: LeafletLib;
  }
}

const LEAFLET_CSS = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';
const LEAFLET_JS = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';

interface LeafletMap {
  remove(): void;
  setView(center: [number, number], zoom: number): void;
  fitBounds(bounds: unknown, options?: unknown): void;
  setMaxBounds(bounds: unknown): void;
}

interface LeafletMarker {
  addTo(map: LeafletMap): LeafletMarker;
  bindTooltip(text: string, options: Record<string, unknown>): void;
}

interface LeafletOutline {
  addTo(map: LeafletMap): LeafletOutline;
  getBounds(): { pad(amount: number): unknown };
}

interface LeafletLib {
  map(el: HTMLElement, options: Record<string, unknown>): LeafletMap;
  tileLayer(url: string, options: Record<string, unknown>): { addTo(map: LeafletMap): void };
  geoJSON(data: unknown, options: Record<string, unknown>): LeafletOutline;
  circleMarker(latlng: [number, number], options: Record<string, unknown>): LeafletMarker;
}

interface MapData {
  county?: unknown;
  selected?: string;
  towns?: { town?: string; latitude?: number; longitude?: number; temp?: number | null; label?: string }[];
}

const maps = new WeakMap<HTMLElement, LeafletMap>();
const waits = new WeakMap<HTMLElement, number>();

function viewOf(doc: Document) {
  return doc.defaultView ?? window;
}

function leafletOf(doc: Document) {
  return viewOf(doc).L;
}

function alive(mapEl: HTMLElement) {
  return mapEl.isConnected !== false && mapEl.dataset.cancelled !== '1';
}

function clearWait(mapEl: HTMLElement, doc: Document) {
  const timer = waits.get(mapEl);
  if (timer != null) viewOf(doc).clearTimeout(timer);
  waits.delete(mapEl);
}

function fail(mapEl: HTMLElement, doc: Document) {
  if (!alive(mapEl) || mapEl.dataset.ready === '1') return;
  clearWait(mapEl, doc);
  const current = maps.get(mapEl);
  if (current) {
    current.remove();
    maps.delete(mapEl);
  }
  mapEl.dataset.loading = '';
  mapEl.replaceChildren();
  mapEl.append('The county map did not load. ');
  const link = doc.createElement('a');
  link.href = 'https://www.weather.gov/';
  link.textContent = 'weather.gov';
  mapEl.append(link);
}

function draw(mapEl: HTMLElement, doc: Document) {
  if (!alive(mapEl) || mapEl.dataset.ready === '1') return;
  const L = leafletOf(doc);
  const raw = doc.getElementById('county-map-data');
  if (!L || !raw) {
    fail(mapEl, doc);
    return;
  }
  let data: MapData = {};
  try {
    data = JSON.parse(raw.textContent || '{}') as MapData;
  } catch {
    fail(mapEl, doc);
    return;
  }
  try {
    const reduce = viewOf(doc).matchMedia('(prefers-reduced-motion: reduce)').matches;
    mapEl.textContent = '';
    const map = L.map(mapEl, {
      scrollWheelZoom: false,
      zoomAnimation: !reduce,
      fadeAnimation: !reduce,
    });
    maps.set(mapEl, map);
    map.setView([30.15, -97.32], 10);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 16,
      attribution: 'Tiles &copy; Esri',
    }).addTo(map);
    L.tileLayer('https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/{z}/{x}/{y}.png', {
      opacity: 0.72,
      attribution: 'Radar: NWS / Iowa Environmental Mesonet',
    }).addTo(map);
    const outline = L.geoJSON(data.county, {
      smoothFactor: 0,
      style: { color: '#0b3a4a', weight: 2.5, fillColor: '#0b3a4a', fillOpacity: 0.08 },
    }).addTo(map);
    const place: Record<string, string> = {
      Elgin: 'top',
      McDade: 'left',
      Paige: 'right',
      Bastrop: 'right',
      'Cedar Creek': 'left',
      Smithville: 'bottom',
    };
    for (const spot of data.towns || []) {
      if (!Number.isFinite(spot.latitude) || !Number.isFinite(spot.longitude)) continue;
      const on = spot.town === data.selected;
      const marker = L.circleMarker([spot.latitude as number, spot.longitude as number], {
        radius: on ? 8 : 6,
        color: '#10281f',
        weight: 2,
        fillColor: on ? '#e2a31b' : '#fbfaf6',
        fillOpacity: 1,
      }).addTo(map);
      const weather = spot.temp == null ? '' : `${spot.temp}°${spot.label ? ` ${spot.label}` : ''}`;
      marker.bindTooltip([spot.town, weather].filter(Boolean).join(' · '), {
        permanent: true,
        direction: place[spot.town || ''] || 'top',
        offset: place[spot.town || ''] === 'bottom' ? [0, 8] : [0, -8],
        className: 'town-tip',
      });
    }
    const bounds = outline.getBounds();
    map.fitBounds(bounds, { padding: [36, 36] });
    map.setMaxBounds(bounds.pad(0.6));
    mapEl.dataset.ready = '1';
    mapEl.dataset.loading = '';
    clearWait(mapEl, doc);
  } catch {
    fail(mapEl, doc);
  }
}

function ensureLeaflet(doc: Document, mapEl: HTMLElement) {
  const view = viewOf(doc);
  if (leafletOf(doc)) {
    draw(mapEl, doc);
    return;
  }
  const head = doc.head || doc.querySelector('head');
  if (!doc.querySelector(`link[href="${LEAFLET_CSS}"]`)) {
    const css = doc.createElement('link');
    css.rel = 'stylesheet';
    css.href = LEAFLET_CSS;
    head?.appendChild(css);
  }
  let script = doc.querySelector<HTMLScriptElement>(`script[src="${LEAFLET_JS}"]`);
  if (script?.dataset.leafletError === '1') {
    fail(mapEl, doc);
    return;
  }
  const created = !script;
  if (!script) {
    script = doc.createElement('script');
    script.src = LEAFLET_JS;
    script.async = true;
  }
  const onLoad = () => {
    if (leafletOf(doc)) draw(mapEl, doc);
    else fail(mapEl, doc);
  };
  const onError = () => {
    script.dataset.leafletError = '1';
    fail(mapEl, doc);
  };
  script.addEventListener('load', onLoad);
  script.addEventListener('error', onError);
  if (created) head?.appendChild(script);
  if (leafletOf(doc)) onLoad();
}

export function stopCountyMap(doc: Document = document) {
  const mapEl = doc.getElementById('county-map');
  if (!mapEl) return;
  mapEl.dataset.cancelled = '1';
  mapEl.dataset.loading = '';
  clearWait(mapEl, doc);
  const map = maps.get(mapEl);
  if (!map) return;
  maps.delete(mapEl);
  try {
    map.remove();
  } catch {
    /* The node is already gone. */
  }
}

export function bootCountyMap(doc: Document = document, timeoutMs = 8000) {
  const mapEl = doc.getElementById('county-map');
  if (!mapEl || mapEl.dataset.ready === '1' || mapEl.dataset.loading === '1') return;
  mapEl.dataset.loading = '1';
  delete mapEl.dataset.cancelled;
  const timer = viewOf(doc).setTimeout(() => {
    if (mapEl.dataset.ready === '1') return;
    fail(mapEl, doc);
  }, timeoutMs);
  waits.set(mapEl, timer);
  ensureLeaflet(doc, mapEl);
}
