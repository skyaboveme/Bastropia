import { featuredFunnelEventParams, featuredFunnelFromSearch } from '../lib/featuredFunnel.ts';

type TrackWindow = Window & { gtag?: (...args: unknown[]) => void };

export function bootFeaturedFunnel(page: string) {
  const funnel = featuredFunnelFromSearch(window.location.search);
  const gtag = (window as TrackWindow).gtag;
  if (typeof gtag === 'function') {
    gtag('event', 'featured_funnel_view', { page_path: page, ...featuredFunnelEventParams(funnel) });
  }
  const form = document.querySelector<HTMLFormElement>('.claim-form');
  form?.addEventListener('submit', () => {
    if (typeof gtag === 'function') {
      gtag('event', 'featured_claim_submit', { page_path: page, ...featuredFunnelEventParams(funnel) });
    }
  });
}
