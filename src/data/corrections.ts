/** A published correction. Add a row when a story is fixed. Do not invent one. */
export type Correction = {
  /** Calendar date the correction was published, YYYY-MM-DD. */
  date: string;
  /** Story path, such as /news/some-story. */
  href: string;
  /** Story title, as published. */
  title: string;
  /** What changed, in one or two plain sentences. */
  change: string;
};

/**
 * Public corrections log. Empty until a labeled fix is recorded.
 * Git history has `updated` dates from answer and FAQ edits. Those are not corrections.
 */
export const corrections: Correction[] = [];

export function correctionDate(iso: string) {
  const [year, month, day] = iso.split('-').map(Number);
  if (!year || !month || !day) return iso;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
