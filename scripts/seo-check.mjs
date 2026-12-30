/**
 * Check indexable HTML in the Astro build.
 *
 * Fails on a missing title, description, canonical, og:image, or h1; duplicate
 * titles or descriptions (listing and paginated pages only warn); a story
 * whose NewsArticle is missing headline, datePublished, author, or publisher;
 * a content image with no alt attribute (an empty alt is allowed when the
 * picture repeats a heading, which is how the partner logos are marked);
 * a broken internal link; or a story the sitemap
 * route does not include.
 *
 * Title length and description length are warnings. A text-only story warns
 * instead of failing on image, because many desk notes have no photo and an
 * invented image would be worse.
 *
 * sitemap.xml is rendered by the worker so live directory listings stay
 * current. When the build does not emit the file, this check requires the
 * route to map every news entry and requires each built story to have a
 * content file. A sitemap.xml in dist/ is used directly when it exists.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = process.cwd();
const dist = process.argv[2] ? join(root, process.argv[2]) : join(root, 'dist');
const htmlRoot = existsSync(join(dist, 'client')) ? join(dist, 'client') : dist;
const failures = [];
const warnings = [];

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const file = join(dir, name);
    const stat = statSync(file);
    if (stat.isDirectory()) walk(file, out);
    else out.push(file);
  }
  return out;
}

function attr(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([\\s\\S]*?)"|'([\\s\\S]*?)')`, 'i'));
  const value = match?.[1] ?? match?.[2] ?? '';
  if (name === 'content') return decode(value);
  return value.toLowerCase();
}

function decode(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function pagePath(file) {
  let rel = relative(htmlRoot, file).split(sep).join('/');
  if (rel.endsWith('/index.html')) rel = rel.slice(0, -'/index.html'.length);
  else if (rel.endsWith('.html')) rel = rel.slice(0, -'.html'.length);
  if (!rel || rel === 'index') return '/';
  return `/${rel}`;
}

function metas(html) {
  const found = [];
  for (const tag of html.matchAll(/<meta\b[^>]*>/gi)) {
    const chunk = tag[0];
    const name = attr(chunk, 'name') || attr(chunk, 'property');
    const content = attr(chunk, 'content');
    if (name) found.push({ name, content });
  }
  return found;
}

function metaContent(list, name) {
  return list.find((item) => item.name === name)?.content ?? '';
}

function idsIn(dir) {
  const folder = join(root, dir);
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((name) => /\.mdx?$/.test(name))
    .map((name) => name.replace(/\.mdx?$/, ''));
}

function quotedSlugs(file, key) {
  if (!existsSync(file)) return [];
  const text = readFileSync(file, 'utf8');
  return [...text.matchAll(new RegExp(`${key}:\\s*['"]([^'"]+)['"]`, 'g'))].map((match) => match[1]);
}

function eventsFromFeed() {
  if (process.env.EVENTS_SOURCE === 'bcc') return true;
  if (process.env.EVENTS_SOURCE === 'local') return false;
  try {
    const text = readFileSync(join(root, 'wrangler.jsonc'), 'utf8');
    return /"EVENTS_SOURCE"\s*:\s*"bcc"/.test(text);
  } catch {
    return false;
  }
}

function loadRoutes() {
  const exact = new Set(['/']);
  const patterns = [];
  const feedEvents = eventsFromFeed();
  const pages = join(root, 'src/pages');
  for (const file of walk(pages)) {
    let rel = relative(pages, file).split(sep).join('/');
    if (!/\.(astro|ts|mjs|js)$/.test(rel)) continue;
    rel = rel.replace(/\.(astro|ts|mjs|js)$/, '');
    if (rel.endsWith('/index')) rel = rel.slice(0, -'/index'.length);
    if (rel === 'index') continue;
    const parts = rel.split('/');
    if (parts.some((part) => part.startsWith('['))) {
      // Feed listings are server-rendered at /events/[id] and are not markdown files.
      const open = parts[0] === 'api' || parts[0] === 'go' || parts[0] === 'ics' || parts[0] === 'ad' || parts[0] === 'ads' || (feedEvents && parts[0] === 'events');
      if (open || parts.includes('[token]') || parts.includes('[slug]') && parts[0] !== 'authors') {
        const pattern = parts.map((part) => (part.startsWith('[') ? '[^/]+' : part)).join('/');
        patterns.push(new RegExp(`^/${pattern}$`));
      }
      continue;
    }
    exact.add(`/${rel}`);
  }
  for (const id of idsIn('src/content/news')) exact.add(`/news/${id}`);
  for (const id of idsIn('src/content/guides')) exact.add(`/guides/${id}`);
  for (const id of idsIn('src/content/events')) exact.add(`/events/${id}`);
  for (const id of idsIn('src/content/social')) exact.add(`/social/${id}`);
  for (const id of idsIn('src/content/updates')) exact.add(`/government/${id}`);
  for (const slug of quotedSlugs(join(root, 'src/data/authors.ts'), 'slug')) exact.add(`/authors/${slug}`);
  for (const slug of quotedSlugs(join(root, 'src/data/towns.ts'), 'slug')) exact.add(`/${slug}`);
  for (const slug of quotedSlugs(join(root, 'src/data/businesses.ts'), 'slug')) exact.add(`/${slug}`);
  for (const slug of quotedSlugs(join(root, 'src/data/partners.ts'), 'vanity')) {
    if (slug !== 'example-partner') exact.add(`/${slug}`);
  }
  const config = existsSync(join(root, 'astro.config.mjs')) ? readFileSync(join(root, 'astro.config.mjs'), 'utf8') : '';
  const redirectStart = config.indexOf('redirects:');
  if (redirectStart !== -1) {
    const slice = config.slice(redirectStart, redirectStart + 2500);
    for (const match of slice.matchAll(/['"](\/[^'"]+)['"]\s*:/g)) exact.add(match[1]);
  }
  for (const file of walk(join(root, 'public'))) {
    const rel = relative(join(root, 'public'), file).split(sep).join('/');
    exact.add(`/${rel}`);
  }
  return { exact, patterns };
}

function normalizePath(pathname) {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.slice(0, -1);
  return pathname || '/';
}

function isListing(pathname) {
  return (
    pathname === '/' ||
    pathname === '/news/topics' ||
    /^\/news\/topic\/[^/]+$/.test(pathname) ||
    /^\/(news|events|directory|eats|social|groups|churches|videos|government|sitemap|guides)$/.test(pathname) ||
    /\/page\/\d+$/.test(pathname)
  );
}

/** One news story. Topic index and topic pages are listings, not articles. */
function isNewsStory(pathname) {
  return /^\/news\/[^/]+$/.test(pathname) && pathname !== '/news/topics';
}

function jsonNodes(html) {
  const nodes = [];
  for (const match of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(match[1]);
      const graph = Array.isArray(data?.['@graph']) ? data['@graph'] : [data];
      for (const node of graph) if (node && typeof node === 'object') nodes.push(node);
    } catch {
      nodes.push(null);
    }
  }
  return nodes;
}

function typesOf(node) {
  const value = node?.['@type'];
  return (Array.isArray(value) ? value : [value]).filter(Boolean);
}

function hasImage(value) {
  if (!value) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.some((item) => hasImage(item));
  if (typeof value === 'object') return hasImage(value.url || value.contentUrl);
  return false;
}

function hasParty(value) {
  if (!value) return false;
  if (Array.isArray(value)) return value.some((item) => hasParty(item));
  if (typeof value !== 'object') return false;
  return Boolean(value.name || value['@id'] || value.url);
}

const routes = loadRoutes();

function known(pathname) {
  const path = normalizePath(pathname);
  if (routes.exact.has(path)) return true;
  return routes.patterns.some((pattern) => pattern.test(path));
}

function localTarget(href, page) {
  if (!href) return null;
  const value = href.trim();
  if (!value || value.startsWith('#') || value.startsWith('?')) return null;
  if (/^(mailto|tel|sms|javascript):/i.test(value)) return null;
  let url;
  try {
    url = new URL(value, `https://bastropia.com${page === '/' ? '/' : page}`);
  } catch {
    return { broken: true, href: value };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const host = url.hostname.replace(/^www\./, '');
  if (host !== 'bastropia.com') return null;
  return { path: normalizePath(url.pathname), href: value };
}

function contentFile(dir, id) {
  return (
    existsSync(join(root, dir, `${id}.md`)) ||
    existsSync(join(root, dir, `${id}.mdx`))
  );
}

function sitemapSource() {
  return ['src/pages/sitemap.xml.ts', 'src/lib/crawlSitemap.ts', 'src/lib/loadCrawlSitemaps.ts']
    .map((file) => {
      const sourcePath = join(root, file);
      return existsSync(sourcePath) ? readFileSync(sourcePath, 'utf8') : '';
    })
    .join('\n');
}

function guidesMapped(source) {
  return source.includes("getCollection('guides')") && source.includes('/guides/${guide.id}') && source.includes("path: '/guides'");
}

function newsMapped(source) {
  return source.includes("getCollection('news')") && source.includes('/news/${story.id}');
}

function sitemapCoverage(stories, guides) {
  // news-sitemap.xml is the 48-hour Google News file. video-sitemap.xml lists videos.
  // Neither is the full sitemap.
  const files = walk(dist).filter((file) => {
    const name = file.split(sep).join('/');
    if (name.endsWith('news-sitemap.xml') || name.endsWith('video-sitemap.xml')) return false;
    return name.endsWith('.xml') || name.endsWith('sitemap.xml');
  });
  const locs = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    if (!text.includes('<loc>')) continue;
    for (const match of text.matchAll(/<loc>([^<]+)<\/loc>/g)) locs.push(decode(match[1]));
  }
  const source = sitemapSource();
  if (locs.length) {
    const have = new Set(locs.map((loc) => normalizePath(new URL(loc, 'https://bastropia.com').pathname)));
    for (const story of stories) {
      if (!have.has(story.path)) failures.push(`${story.path} is missing from sitemap.xml`);
    }
    const mainSitemap = files.filter((file) => /\/sitemap\.xml$/.test(file.split(sep).join('/')) && !file.endsWith('news-sitemap.xml') && !file.endsWith('video-sitemap.xml'));
    if (mainSitemap.length) {
      const listed = new Set();
      for (const file of mainSitemap) {
        const text = readFileSync(file, 'utf8');
        for (const match of text.matchAll(/<loc>([^<]+)<\/loc>/g)) {
          listed.add(normalizePath(new URL(decode(match[1]), 'https://bastropia.com').pathname));
        }
      }
      for (const guide of guides) {
        if (!listed.has(guide.path)) failures.push(`${guide.path} is missing from sitemap.xml`);
      }
    } else if (!guidesMapped(source)) {
      failures.push('sitemap.xml in the build does not list guides, and the sitemap route does not map them');
    }
    for (const guide of guides) {
      const id = guide.path.split('/').pop();
      if (!contentFile('src/content/guides', id)) {
        failures.push(`${guide.path} is not in sitemap.xml because it has no guide content file`);
      }
    }
    return `sitemap.xml in the build lists ${locs.length} URLs`;
  }
  if (!newsMapped(source)) {
    failures.push('sitemap.xml is not in the build, and the sitemap route does not map every news story');
  }
  if (!guidesMapped(source)) {
    failures.push('sitemap.xml is not in the build, and the sitemap route does not map every guide');
  }
  for (const story of stories) {
    const id = story.path.split('/').pop();
    if (!contentFile('src/content/news', id)) {
      failures.push(`${story.path} is not in sitemap.xml because it has no news content file`);
    }
  }
  for (const guide of guides) {
    const id = guide.path.split('/').pop();
    if (!contentFile('src/content/guides', id)) {
      failures.push(`${guide.path} is not in sitemap.xml because it has no guide content file`);
    }
  }
  return 'sitemap.xml is rendered by the worker; the route maps every news file and every guide, and each built page has a content file';
}

function checkPage(file, html) {
  const path = pagePath(file);
  const meta = metas(html);
  const robots = metaContent(meta, 'robots');
  if (/\bnoindex\b/i.test(robots)) return null;
  const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
  const description = metaContent(meta, 'description');
  const canonical = html.match(/<link[^>]*rel=["']canonical["'][^>]*>/i)?.[0]?.match(/href=["']([^"']+)["']/i)?.[1] ?? '';
  const image = metaContent(meta, 'og:image');
  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  if (!title) failures.push(`${path} is missing a title`);
  else if (title.length > 65) warnings.push(`${path} title is ${title.length} characters: ${title}`);
  if (!description) failures.push(`${path} is missing a meta description`);
  else if (description.length < 50 || description.length > 160) {
    warnings.push(`${path} description is ${description.length} characters (want 50–160)`);
  }
  if (!canonical) failures.push(`${path} is missing a canonical`);
  if (!image) failures.push(`${path} is missing og:image`);
  if (!h1s.length) failures.push(`${path} is missing an h1`);
  else if (h1s.length > 1) warnings.push(`${path} has ${h1s.length} h1 elements`);

  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? '';
  for (const tag of main.matchAll(/<img\b[^>]*>/gi)) {
    const chunk = tag[0];
    const quoted = chunk.match(/\balt\s*=\s*(["'])([\s\S]*?)\1/i);
    const present = Boolean(quoted) || /\balt(?=\s|\/|>)/i.test(chunk);
    if (!present) failures.push(`${path} has a content image with no alt attribute`);
  }

  for (const tag of html.matchAll(/<a\b[^>]*href=(["'])([\s\S]*?)\1/gi)) {
    const target = localTarget(tag[2], path);
    if (!target) continue;
    if (target.broken || !known(target.path)) failures.push(`${path} links to ${target.href}, which is not a page or file`);
  }

  if (/^\/guides\/[^/]+$/.test(path)) {
    const nodes = jsonNodes(html);
    if (nodes.includes(null)) failures.push(`${path} has JSON-LD that did not parse`);
    const webpage = nodes.find((node) => node && typesOf(node).includes('WebPage'));
    if (!webpage) failures.push(`${path} is missing WebPage JSON-LD`);
    const article = nodes.find((node) => node && typesOf(node).includes('Article'));
    if (!article) failures.push(`${path} is missing Article JSON-LD`);
    else {
      if (!String(article.headline ?? '').trim()) failures.push(`${path} Article is missing headline`);
      if (!String(article.dateModified ?? '').trim()) failures.push(`${path} Article is missing dateModified`);
      if (!hasParty(article.author)) failures.push(`${path} Article is missing author`);
      if (!hasParty(article.publisher)) failures.push(`${path} Article is missing publisher`);
    }
    const crumbs = nodes.find((node) => node && typesOf(node).includes('BreadcrumbList'));
    if (!crumbs) failures.push(`${path} is missing BreadcrumbList JSON-LD`);
    if (!/Last updated/i.test(html)) failures.push(`${path} is missing a visible Last updated date`);
    if (/Frequently asked questions/i.test(html)) {
      const faq = nodes.find((node) => node && typesOf(node).includes('FAQPage'));
      const questions = Array.isArray(faq?.mainEntity) ? faq.mainEntity : [];
      if (!faq) failures.push(`${path} is missing FAQPage JSON-LD`);
      else if (!questions.length) failures.push(`${path} FAQPage has no questions`);
      else if (questions.some((question) => !String(question?.name ?? '').trim() || !String(question?.acceptedAnswer?.text ?? '').trim())) {
        failures.push(`${path} FAQPage has a question without an answer`);
      }
    }
  }

  if (isNewsStory(path)) {
    const nodes = jsonNodes(html);
    if (nodes.includes(null)) failures.push(`${path} has NewsArticle JSON-LD that did not parse`);
    const article = nodes.find((node) => node && typesOf(node).includes('NewsArticle'));
    if (!article) failures.push(`${path} is missing NewsArticle JSON-LD`);
    else {
      if (!String(article.headline ?? '').trim()) failures.push(`${path} NewsArticle is missing headline`);
      if (!String(article.datePublished ?? '').trim()) failures.push(`${path} NewsArticle is missing datePublished`);
      if (!String(article.dateModified ?? '').trim()) failures.push(`${path} NewsArticle is missing dateModified`);
      if (!hasParty(article.author)) failures.push(`${path} NewsArticle is missing author`);
      if (!hasParty(article.publisher)) failures.push(`${path} NewsArticle is missing publisher`);
      if (!hasImage(article.publisher?.logo)) failures.push(`${path} NewsArticle publisher is missing a logo`);
      if (!hasImage(article.image)) failures.push(`${path} NewsArticle is missing image`);
    }
  }

  return { path, title, description };
}

function duplicates(pages, field) {
  const groups = new Map();
  for (const page of pages) {
    const value = page[field];
    if (!value) continue;
    const list = groups.get(value) ?? [];
    list.push(page.path);
    groups.set(value, list);
  }
  for (const [value, paths] of groups) {
    if (paths.length < 2) continue;
    const line = `${field} “${value.slice(0, 80)}” is on ${paths.join(', ')}`;
    if (paths.every((path) => isListing(path))) warnings.push(`listing pages share a ${line}`);
    else failures.push(`duplicate ${line}`);
  }
}

function printList(label, items) {
  if (!items.length) return;
  console.log(`\n${label}`);
  const shown = items.slice(0, 40);
  for (const item of shown) console.log(`- ${item}`);
  if (items.length > shown.length) console.log(`- ${items.length - shown.length} more`);
}

if (!existsSync(dist)) {
  console.error(`SEO check: ${dist} does not exist. Run npm run build first.`);
  process.exit(1);
}

const htmlFiles = walk(htmlRoot).filter((file) => file.endsWith('.html'));
const pages = [];
let skipped = 0;
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  if (!/<html[\s>]/i.test(html)) continue;
  const page = checkPage(file, html);
  if (!page) skipped += 1;
  else pages.push(page);
}
duplicates(pages, 'title');
duplicates(pages, 'description');
const stories = pages.filter((page) => isNewsStory(page.path));
const guides = pages.filter((page) => /^\/guides\/[^/]+$/.test(page.path));
const sitemapNote = sitemapCoverage(stories, guides);

function expectSource(file, needle, message) {
  const text = existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : '';
  if (!text.includes(needle)) failures.push(message);
}

expectSource('src/components/Footer.astro', 'href="/guides"', 'the footer does not link /guides');
expectSource('src/components/Header.astro', "href: '/guides'", 'the main nav does not link /guides');
expectSource('src/lib/llmsGuide.ts', '/guides/', 'llms.txt does not list guide pages');
expectSource('scripts/indexnow.mjs', 'src/content/guides/', 'the IndexNow ping list does not include guides');
expectSource('src/pages/[town].astro', 'Guides for', 'town pages do not include a Guides for <town> section');
const allowlist = existsSync(join(root, 'scripts/content-pr-allowlist.mjs'))
  ? readFileSync(join(root, 'scripts/content-pr-allowlist.mjs'), 'utf8')
  : '';
if (allowlist.includes('content/guides')) {
  failures.push('guides were added to the content auto-merge allowlist');
}

console.log(`SEO check: ${pages.length} indexable pages, ${skipped} noindex pages skipped, ${stories.length} stories, ${guides.length} guides`);
console.log(sitemapNote);
printList('Warnings', warnings);
printList('Failures', failures);
if (failures.length) {
  console.error(`\nSEO check failed: ${failures.length} failure${failures.length === 1 ? '' : 's'}, ${warnings.length} warning${warnings.length === 1 ? '' : 's'}.`);
  process.exit(1);
}
console.log(`\nSEO check passed with ${warnings.length} warning${warnings.length === 1 ? '' : 's'}.`);
