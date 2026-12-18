/**
 * Tell IndexNow about URLs that changed in this deploy.
 * A failed ping must not fail the deploy. This file always exits 0.
 *
 * The list is live URLs for pages this push changed, every URL in the live
 * news sitemap, and the homepage, /news, and /events. Duplicates are dropped
 * and the list is capped at 10,000.
 */
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const HOST = 'bastropia.com';
const ORIGIN = `https://${HOST}`;
const KEY = 'fd5ac567213d0f904e3bed61361c9b84';
const CAP = 10000;
// Unlisted noindex previews. Do not announce them until they go public.
const UNLISTED = new Set(['behind-the-scenes']);

function git(command) {
  return execSync(command, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function matchesKey(name, value) {
  try {
    return readFileSync(join('public', name), 'utf8').trim() === value;
  } catch {
    return false;
  }
}

function indexNowKey() {
  if (matchesKey(`${KEY}.txt`, KEY)) return KEY;
  for (const name of readdirSync('public')) {
    if (!/^[a-f0-9]{16,128}\.txt$/.test(name)) continue;
    const value = name.slice(0, -4);
    if (matchesKey(name, value)) return value;
  }
  return '';
}

function changedFiles() {
  let head = '';
  try {
    head = git('git rev-parse HEAD');
  } catch {
    return [];
  }
  const before = (process.env.INDEXNOW_BEFORE || '').trim().toLowerCase();
  if (/^[0-9a-f]{40}$/.test(before) && !/^0+$/.test(before)) {
    try {
      git(`git fetch --depth=1 origin ${before}`);
    } catch {
      /* already local, or the remote does not have it */
    }
    try {
      return git(`git diff --name-only ${before} ${head}`).split('\n').filter(Boolean);
    } catch {
      /* fall through to the parent commit */
    }
  }
  try {
    return git('git diff --name-only HEAD^ HEAD').split('\n').filter(Boolean);
  } catch {
    return [];
  }
}

function slug(file) {
  return (file.split('/').pop() ?? '').replace(/\.mdx?$/, '');
}

function urlsFor(file) {
  if (file.startsWith('src/content/news/')) {
    const name = slug(file);
    return name ? [`${ORIGIN}/news/${name}`] : [];
  }
  if (file.startsWith('src/content/guides/')) {
    const name = slug(file);
    return name ? [`${ORIGIN}/guides/${name}`, `${ORIGIN}/guides`] : [];
  }
  if (file.startsWith('src/content/events/')) {
    const name = slug(file);
    return name ? [`${ORIGIN}/events/${name}`] : [];
  }
  if (file.startsWith('src/content/social/')) {
    const name = slug(file);
    return name ? [`${ORIGIN}/social/${name}`] : [];
  }
  if (file.startsWith('src/content/updates/')) {
    const name = slug(file);
    return name ? [`${ORIGIN}/government/${name}`, `${ORIGIN}/government`] : [];
  }
  if (file.startsWith('src/content/decisions/')) return [`${ORIGIN}/government/court-decisions`];
  if (!file.startsWith('src/pages/') || file.includes('/api/')) return [];
  let route = file.slice('src/pages/'.length).replace(/\.(astro|ts|mjs|js|md|mdx)$/, '');
  if (route.endsWith('/index')) route = route.slice(0, -'/index'.length);
  if (route === 'index') return [`${ORIGIN}/`];
  if (route.startsWith('desk')) return [];
  if (UNLISTED.has(route)) return [];
  if (route.includes('[')) {
    const section = route.split('[')[0].replace(/\/$/, '');
    return [section ? `${ORIGIN}/${section}` : `${ORIGIN}/`];
  }
  return [`${ORIGIN}/${route}`];
}

function sitemapLocs(xml) {
  const urls = [];
  for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/gi)) {
    const url = match[1]
      .trim()
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");
    if (url === ORIGIN || url.startsWith(`${ORIGIN}/`)) urls.push(url);
  }
  return urls;
}

async function newsSitemapUrls() {
  try {
    const response = await fetch(`${ORIGIN}/news-sitemap.xml`, {
      headers: { accept: 'application/xml, text/xml' },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      console.log(`IndexNow news sitemap HTTP status: ${response.status}`);
      return [];
    }
    return sitemapLocs(await response.text());
  } catch (error) {
    const message = error instanceof Error ? error.message : 'request failed';
    console.log(`IndexNow news sitemap skipped: ${message}`);
    return [];
  }
}

async function main() {
  const key = indexNowKey();
  if (!key) {
    console.log('IndexNow skipped: no key file in public/.');
    return;
  }
  const urls = new Set([`${ORIGIN}/`, `${ORIGIN}/news`, `${ORIGIN}/events`]);
  for (const file of changedFiles()) {
    for (const url of urlsFor(file)) urls.add(url);
  }
  for (const url of await newsSitemapUrls()) urls.add(url);
  const urlList = [...urls].slice(0, CAP);
  console.log(`IndexNow key location: ${ORIGIN}/${key}.txt`);
  console.log(`IndexNow: ${urlList.length} URL${urlList.length === 1 ? '' : 's'}`);
  for (const url of urlList) console.log(`  ${url}`);
  if (process.env.INDEXNOW_DRY === '1') {
    console.log('IndexNow dry run; not submitted.');
    return;
  }
  const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: HOST,
      key,
      keyLocation: `${ORIGIN}/${key}.txt`,
      urlList,
    }),
    signal: AbortSignal.timeout(20000),
  });
  console.log(`IndexNow HTTP status: ${response.status}`);
}

main()
  .catch((error) => {
    const message = error instanceof Error ? error.message : 'request failed';
    console.log(`IndexNow skipped: ${message}`);
  })
  .finally(() => {
    process.exit(0);
  });
