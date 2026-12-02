import { newestJustOpenedPath, newestOpened, type OpenedPlace } from './justOpened';

const files = import.meta.glob('../data/just-opened/*.json', { eager: true, import: 'default' });

export function loadJustOpened(): OpenedPlace[] {
  const path = newestJustOpenedPath(Object.keys(files));
  const raw = path ? files[path] : null;
  if (!raw) return [];
  return newestOpened(raw);
}
