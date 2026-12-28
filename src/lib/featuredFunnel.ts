/** Campaign tokens kept on the featured-offer and claim pages. Unsafe values become empty. */

export type FeaturedFunnel = {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  ref: string;
};

export const emptyFeaturedFunnel: FeaturedFunnel = {
  utmSource: '',
  utmMedium: '',
  utmCampaign: '',
  utmContent: '',
  ref: '',
};

function trackingToken(value: unknown, max: number) {
  const text = String(value ?? '')
    .trim()
    .toLowerCase()
    .slice(0, max);
  if (!text || !/^[a-z0-9][a-z0-9_-]*$/.test(text)) return '';
  return text;
}

export function sanitizeFeaturedFunnel(input: {
  utm_source?: unknown;
  utm_medium?: unknown;
  utm_campaign?: unknown;
  utm_content?: unknown;
  ref?: unknown;
  utmSource?: unknown;
  utmMedium?: unknown;
  utmCampaign?: unknown;
  utmContent?: unknown;
}): FeaturedFunnel {
  return {
    utmSource: trackingToken(input.utm_source ?? input.utmSource, 64),
    utmMedium: trackingToken(input.utm_medium ?? input.utmMedium, 64),
    utmCampaign: trackingToken(input.utm_campaign ?? input.utmCampaign, 64),
    utmContent: trackingToken(input.utm_content ?? input.utmContent, 64),
    ref: trackingToken(input.ref, 64),
  };
}

export function featuredFunnelFromSearch(search: URLSearchParams | string) {
  const params = typeof search === 'string' ? new URLSearchParams(search.startsWith('?') ? search.slice(1) : search) : search;
  return sanitizeFeaturedFunnel({
    utm_source: params.get('utm_source') || '',
    utm_medium: params.get('utm_medium') || '',
    utm_campaign: params.get('utm_campaign') || '',
    utm_content: params.get('utm_content') || '',
    ref: params.get('ref') || '',
  });
}

/** Query string without a leading ?. Empty when every campaign field is blank. */
export function featuredFunnelSearch(funnel?: Partial<FeaturedFunnel> | null) {
  const clean = sanitizeFeaturedFunnel(funnel ?? {});
  const params = new URLSearchParams();
  if (clean.utmSource) params.set('utm_source', clean.utmSource);
  if (clean.utmMedium) params.set('utm_medium', clean.utmMedium);
  if (clean.utmCampaign) params.set('utm_campaign', clean.utmCampaign);
  if (clean.utmContent) params.set('utm_content', clean.utmContent);
  if (clean.ref) params.set('ref', clean.ref);
  return params.toString();
}

export function withFeaturedFunnel(path: string, funnel?: Partial<FeaturedFunnel> | null) {
  const clean = sanitizeFeaturedFunnel(funnel ?? {});
  const [base, rawQuery = ''] = path.split('?');
  const params = new URLSearchParams(rawQuery);
  if (clean.utmSource && !params.has('utm_source')) params.set('utm_source', clean.utmSource);
  if (clean.utmMedium && !params.has('utm_medium')) params.set('utm_medium', clean.utmMedium);
  if (clean.utmCampaign && !params.has('utm_campaign')) params.set('utm_campaign', clean.utmCampaign);
  if (clean.utmContent && !params.has('utm_content')) params.set('utm_content', clean.utmContent);
  if (clean.ref && !params.has('ref')) params.set('ref', clean.ref);
  const extra = params.toString();
  return extra ? `${base}?${extra}` : base;
}

export function featuredFunnelEventParams(funnel?: Partial<FeaturedFunnel> | null) {
  const clean = sanitizeFeaturedFunnel(funnel ?? {});
  const params: Record<string, string> = {};
  if (clean.utmSource) params.utm_source = clean.utmSource;
  if (clean.utmMedium) params.utm_medium = clean.utmMedium;
  if (clean.utmCampaign) params.utm_campaign = clean.utmCampaign;
  if (clean.utmContent) params.utm_content = clean.utmContent;
  if (clean.ref) params.ref = clean.ref;
  return params;
}
