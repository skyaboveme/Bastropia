import { vanityForLegacy } from '../data/partners.ts';

/**
 * Old addresses that Astro's redirect table was not applying on the worker.
 * Keys are lowercase paths without a trailing slash.
 */
const aliases: Record<string, string> = {
  '/602-brewing-company': '/602',
  '/602brewing': '/602',
  '/mr-brew-coffee': '/mrbrew',
  '/mrbrewcoffee': '/mrbrew',
  '/bastrop-mobile': '/bastropmobile',
  '/bastrop-mobile-services': '/bastropmobile',
  '/go-vote': '/results',
  '/about-bastropia': '/about',
  '/calendar': '/events',
};

function slashless(pathname: string) {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.replace(/\/+$/, '') || '/';
  return pathname;
}

/**
 * One path correction: trailing slash, a renamed partner slug, or a retired section.
 * The caller sends the visitor there in a single 301, including when the host also changes.
 */
export function normalizedPath(pathname: string): string {
  const bare = slashless(pathname);
  const legacy = vanityForLegacy(bare.slice(1));
  if (legacy && legacy.toLowerCase() !== bare.toLowerCase()) return legacy;
  const alias = aliases[bare.toLowerCase()];
  if (alias && alias !== bare) return alias;
  return bare;
}
