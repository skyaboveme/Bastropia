/**
 * Outlets Bastropia does not use. Checked on every feed, cache, and credit
 * so a blocked story cannot come back through another outlet's link.
 */
export const blockedSources = [
  { name: 'Community Impact', hosts: ['communityimpact.com'] },
  { name: 'Smithville Texas News', hosts: ['smithvilletexasnews.com'] },
] as const;

function compact(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function hostOf(href: string | undefined) {
  if (!href) return '';
  try {
    return new URL(href).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

export function isBlockedSource(input: { href?: string; name?: string }) {
  const host = hostOf(input.href);
  const name = compact(input.name || '');
  return blockedSources.some((source) => {
    if (host && source.hosts.some((blocked) => host === blocked || host.endsWith(`.${blocked}`))) return true;
    const key = compact(source.name);
    return Boolean(name) && (name === key || name.startsWith(key));
  });
}
