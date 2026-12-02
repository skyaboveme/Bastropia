import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { partnerLegacySlugs, partnerVanitySlugs } from '../src/data/partners.ts';

const root = join(import.meta.dirname, '..');
const pageDir = join(root, 'src/pages');
const reserved = new Set<string>();

for (const entry of readdirSync(pageDir, { withFileTypes: true })) {
  const name = entry.name.replace(/\.(astro|ts|mjs|xml\.ts|txt\.ts)$/i, '');
  if (!name || name.startsWith('[')) continue;
  reserved.add(name.toLowerCase());
}

for (const town of ['bastrop', 'elgin', 'smithville', 'cedar-creek', 'mcdade', 'paige']) reserved.add(town);

const taken = new Set<string>();
for (const vanity of partnerVanitySlugs) {
  const key = vanity.toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key)) {
    throw new Error(`Partner vanity "${vanity}" must be a short lowercase slug.`);
  }
  if (reserved.has(key)) {
    throw new Error(`Partner vanity "/${vanity}" collides with an existing page. Pick another slug.`);
  }
  if (taken.has(key)) throw new Error(`Partner vanity "/${vanity}" is used twice.`);
  taken.add(key);
}

for (const legacy of partnerLegacySlugs) {
  const key = legacy.toLowerCase();
  if (taken.has(key) && !partnerVanitySlugs.some((vanity) => vanity.toLowerCase() === key)) {
    throw new Error(`Partner legacy slug "${legacy}" collides with a vanity URL.`);
  }
}

console.log(`Partner slugs ok (${partnerVanitySlugs.length} vanity, ${reserved.size} reserved pages).`);
