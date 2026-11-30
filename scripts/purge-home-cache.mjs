/**
 * Drop the cached homepage after a deploy.
 * caches.default keeps the previous HTML until its fresh and stale windows
 * end, and that entry is what https://bastropia.com/ serves. The new Worker
 * version uses a different cache key. This clears the URL visitors request.
 */
const ZONE_NAME = 'bastropia.com';
const API = 'https://api.cloudflare.com/client/v4';
const FILES = [
  'https://bastropia.com/',
  'https://bastropia.com/index.html',
  'https://www.bastropia.com/',
  'https://www.bastropia.com/index.html',
];

const token = process.env.CLOUDFLARE_API_TOKEN || '';
if (!token) {
  console.error('CLOUDFLARE_API_TOKEN is unset, so the homepage cache was not purged.');
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
};

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { ...headers, ...options.headers },
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { raw: text };
  }
  return { response, body };
}

const zone = await api(`/zones?name=${ZONE_NAME}`);
const zoneId = zone.body?.result?.[0]?.id;
if (!zone.response.ok || !zone.body?.success || !zoneId) {
  console.error(`Zone lookup for ${ZONE_NAME} failed (${zone.response.status}).`);
  console.error(JSON.stringify(zone.body?.errors || zone.body));
  process.exit(1);
}

const purged = await api(`/zones/${zoneId}/purge_cache`, {
  method: 'POST',
  body: JSON.stringify({ files: FILES }),
});
if (!purged.response.ok || purged.body?.success === false) {
  console.error(`Homepage cache purge failed (${purged.response.status}).`);
  console.error(JSON.stringify(purged.body?.errors || purged.body));
  process.exit(1);
}

console.log(`Purged ${FILES.join(', ')}`);
