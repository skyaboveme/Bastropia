/**
 * Morning and Evening Bastropia Daily editions.
 * Evening titles contain "Evening Edition"; every other Daily title is morning.
 */

export type DailyEdition = 'morning' | 'evening';

const EVENING_EDITION = /evening edition/i;

export function isEveningEditionTitle(title: string | null | undefined) {
  return EVENING_EDITION.test(title ?? '');
}

export function dailyEditionFromTitle(title: string | null | undefined): DailyEdition {
  return isEveningEditionTitle(title) ? 'evening' : 'morning';
}

export function dailyEditionName(edition: DailyEdition) {
  return edition === 'evening' ? 'Evening Edition' : 'Morning Edition';
}

/** Heading for the Daily embed. Empty title keeps the generic show name. */
export function dailyFeatureHeading(title: string | null | undefined) {
  if (!title?.trim()) return 'Bastropia Daily';
  return `Bastropia Daily · ${dailyEditionName(dailyEditionFromTitle(title))}`;
}

export function dailyFeatureDek(title: string | null | undefined) {
  if (!title?.trim()) return 'The newest full episode from the Bastropia YouTube channel.';
  return dailyEditionFromTitle(title) === 'evening'
    ? "Tonight's newest episode from the Bastropia YouTube channel."
    : "This morning's newest episode from the Bastropia YouTube channel.";
}

export function dailyFeatureBadge(title: string | null | undefined, fallback = 'Latest episode') {
  if (!title?.trim()) return fallback;
  return dailyEditionName(dailyEditionFromTitle(title));
}

/** Source line on /videos and TV posters. */
export function dailySourceLabel(title: string | null | undefined) {
  return dailyFeatureHeading(title);
}
