import { recentJustOpened, type OpenedPlace } from './justOpened';

const files = import.meta.glob('../data/just-opened/*.json', { eager: true, import: 'default' });

export function loadJustOpened(now = new Date()): OpenedPlace[] {
  const raws = Object.values(files).filter((raw): raw is { entries?: unknown } => Boolean(raw) && typeof raw === 'object');
  return recentJustOpened(raws, now);
}
