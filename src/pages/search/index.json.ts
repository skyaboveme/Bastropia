export const prerender = false;

import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { serviceGroups } from '../../data/services';
import { loadDirectoryEntries } from '../../lib/directoryFeed';
import { hasEnded } from '../../lib/events';
import { listEvents } from '../../lib/eventSource';
import { buildSiteSearchIndex } from '../../lib/siteSearchIndex';
import { formatMedium } from '../../lib/time';

export const GET: APIRoute = async ({ request }) => {
  const now = new Date();
  const [news, guides, updates, decisions, social, listed, directory] = await Promise.all([
    getCollection('news'),
    getCollection('guides'),
    getCollection('updates'),
    getCollection('decisions'),
    getCollection('social'),
    listEvents(),
    loadDirectoryEntries(),
  ]);
  const items = buildSiteSearchIndex({
    formatDate: formatMedium,
    news,
    events: listed.events.filter((event) => !hasEnded(event, now)),
    guides,
    updates,
    decisions,
    social,
    directory: directory.map((entry) => ({
      name: entry.name,
      category: entry.category,
      town: entry.town,
      href: entry.href,
      summary: entry.summary,
    })),
    services: serviceGroups.flatMap((group) =>
      group.items.map((service) => ({
        name: service.name,
        detail: service.detail,
        phone: service.phone,
        group: group.title,
      })),
    ),
  });
  const body = JSON.stringify({ items });
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(body));
  const etag = `"${[...new Uint8Array(digest)].slice(0, 8).map((byte) => byte.toString(16).padStart(2, '0')).join('')}"`;
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    etag,
    'cache-control': 'public, max-age=300, s-maxage=300',
  };
  if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
  return new Response(body, { headers });
};
