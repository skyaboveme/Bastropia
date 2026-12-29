/**
 * Indexable directory listing URLs for sitemap-pages.xml.
 * Uses the same listingIndexable rule that decides noindex on the page.
 * Partner vanities stay on the partner list already in the pages sitemap.
 */
import { partnerLinkFor } from '../data/partners.ts';
import { specialsForSlug } from '../data/listingSpecials.ts';
import { listingIsFeatured } from './directoryAds.ts';
import { listingIndexable } from './listingIndex.ts';

export type ListingSitemapEntry = {
  href: string;
  name: string;
  id?: string;
  ownerVerified?: boolean;
  featured?: boolean;
  tier?: string | null;
  source?: string | null;
  summary?: string | null;
};

function listingPath(href: string) {
  const path = href.split('?')[0].replace(/\/+$/, '');
  if (!path.startsWith('/') || path === '/' || path.startsWith('//')) return '';
  return path;
}

export function listingSitemapPaths(entries: ListingSitemapEntry[]) {
  const paths: string[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    const path = listingPath(entry.href);
    if (!path || seen.has(path)) continue;
    const partnerHref = partnerLinkFor({ name: entry.name, href: path });
    if (partnerHref) continue;
    const slug = path.replace(/^\//, '');
    const featured =
      Boolean(entry.featured) ||
      specialsForSlug(slug).featured ||
      listingIsFeatured({ id: entry.id || slug, name: entry.name, href: path, tier: entry.tier ?? undefined });
    if (
      !listingIndexable({
        ownerVerified: entry.ownerVerified,
        featured,
        tier: entry.tier,
        source: entry.source,
        partnerHref,
        description: entry.summary,
      })
    ) {
      continue;
    }
    seen.add(path);
    paths.push(path);
  }
  return paths;
}
