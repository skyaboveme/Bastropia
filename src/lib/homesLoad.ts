import { newestHomesPath, publicHomes } from './homes';

const files = import.meta.glob('../data/homes/*.json', { eager: true, import: 'default' });

export function loadHomes() {
  const path = newestHomesPath(Object.keys(files));
  const raw = path ? files[path] : null;
  if (!raw) throw new Error('No dated homes snapshot in src/data/homes. Add YYYY-MM-DD.json and rebuild.');
  return publicHomes(raw);
}
