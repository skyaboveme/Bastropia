/** Last-visit cutoff for the "New" badge. localStorage only. No cookies and no network. */

export const VISIT_KEY = 'bastropia-last-visit';
export const VISIT_SESSION = 'bastropia-visit-open';

export type VisitState = { seen: number | null; visit: number };

export function readVisit(raw: string | null): VisitState | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as { seen?: unknown; visit?: unknown };
    if (typeof data.visit !== 'number' || !Number.isFinite(data.visit)) return null;
    const seen = typeof data.seen === 'number' && Number.isFinite(data.seen) ? data.seen : null;
    return { seen, visit: data.visit };
  } catch {
    return null;
  }
}

/**
 * First visit stores now and shows nothing.
 * A later visit badges stories published after the previous arrival, and keeps
 * that cutoff while the same tab session is open.
 */
export function nextVisit(state: VisitState | null, now: number, sameVisit: boolean) {
  if (!state) return { cutoff: null as number | null, next: { seen: null, visit: now }, show: false };
  if (sameVisit) return { cutoff: state.seen, next: state, show: state.seen !== null };
  return { cutoff: state.visit, next: { seen: state.visit, visit: now }, show: true };
}

export function publishedAfter(iso: string | null, cutoff: number) {
  const at = Date.parse(iso || '');
  return Number.isFinite(at) && at > cutoff;
}
