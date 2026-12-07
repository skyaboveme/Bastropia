import { justOpenedPathWithEntries, newestOpened, type OpenedPlace } from './justOpened';

const files = import.meta.glob('../data/just-opened/*.json', { eager: true, import: 'default' });

export function loadJustOpened(): OpenedPlace[] {
  const path = justOpenedPathWithEntries(
    Object.entries(files).map(([filePath, raw]) => ({
      path: filePath,
      entries: (raw as { entries?: unknown } | null)?.entries,
    })),
  );
  const raw = path ? files[path] : null;
  if (!raw) return [];
  return newestOpened(raw);
}
