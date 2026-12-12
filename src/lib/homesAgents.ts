import { directoryMapFor } from './directoryMaps.ts';

export type HomesAgent = {
  name: string;
  category: string;
  town: string | null;
  phone?: string;
  phoneHref?: string;
  website?: string | null;
  href: string;
  pageHref: string;
  featured: boolean;
};

const agentCategory = /^(realtors|real estate brokers)$/i;

export function isHomesAgent(entry: { category: string }) {
  return agentCategory.test(entry.category.trim());
}

export function homesAgentPage(entry: { name: string; town?: string | null; href: string; source?: string }) {
  if (entry.source === 'partner' && entry.href.startsWith('/')) return entry.href;
  if (entry.href.startsWith('/directory/')) return entry.href;
  const local = entry.href.startsWith('/') ? entry.href.slice(1).split('?')[0].replace(/\/+$/, '') : '';
  if (local && !local.includes('/')) return `/directory/${local}`;
  const map = directoryMapFor(entry);
  if (map?.slug) return `/directory/${map.slug}`;
  const params = new URLSearchParams({ category: 'real-estate', q: entry.name });
  return `/directory?${params.toString()}`;
}

export function homesAgents<T extends {
  name: string;
  category: string;
  town: string | null;
  phone?: string;
  phoneHref?: string;
  website?: string | null;
  href: string;
  tier?: string;
  source?: string;
}>(entries: T[]): HomesAgent[] {
  const seen = new Set<string>();
  return entries
    .filter(isHomesAgent)
    .map((entry) => ({
      name: entry.name,
      category: entry.category,
      town: entry.town,
      phone: entry.phone,
      phoneHref: entry.phoneHref,
      website: entry.website,
      href: entry.href,
      pageHref: homesAgentPage(entry),
      featured: entry.tier === 'featured' || entry.tier === 'charter',
    }))
    .filter((agent) => {
      const key = agent.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name));
}
