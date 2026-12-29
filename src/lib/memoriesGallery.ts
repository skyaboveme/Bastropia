import type { MemoriesEntry } from './memoriesContest';

export type MemoriesGalleryCard = {
  id: string;
  firstName: string;
  town: string;
  year: string;
  place: string;
  story: string;
  photoPath: string;
};

export function memoriesFirstName(name: string) {
  const first = name.trim().split(/\s+/)[0] || '';
  return first.replace(/[^A-Za-zÀ-ÿ'’-]/g, '').slice(0, 40) || 'Neighbor';
}

export function memoriesGalleryApproved(value: unknown) {
  return Number(value) === 1;
}

/** Public gallery fields only. Email, full name, and photo keys stay off this card. */
export function memoriesGalleryCard(entry: MemoriesEntry & { gallery_approved?: number }): MemoriesGalleryCard | null {
  if (!memoriesGalleryApproved(entry.gallery_approved)) return null;
  return {
    id: entry.id,
    firstName: memoriesFirstName(entry.name),
    town: entry.city,
    year: entry.year_approx,
    place: entry.place,
    story: entry.story,
    photoPath: `/api/memories/gallery/${entry.id}`,
  };
}

export function memoriesGalleryCards(entries: Array<MemoriesEntry & { gallery_approved?: number }>) {
  return entries.map(memoriesGalleryCard).filter((card): card is MemoriesGalleryCard => Boolean(card));
}
