import type { APIRoute } from 'astro';
import { GET as index } from './sitemap.xml';

export const prerender = false;

/** Same index as /sitemap.xml, so an older robots.txt line still resolves. */
export const GET: APIRoute = index;
