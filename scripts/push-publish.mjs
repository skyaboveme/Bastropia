import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PUSH_WINDOW_MS = 36 * 60 * 60 * 1000;

export function parseNewsFile(text) {
  if (!text.startsWith('---')) return null;
  const end = text.indexOf('\n---', 3);
  if (end < 0) return null;
  const front = text.slice(3, end);
  function scalar(key) {
    const match = front.match(new RegExp(`^${key}:[ \\t]*(.+)$`, 'm'));
    if (!match) return '';
    return match[1].trim().replace(/^["']|["']$/g, '');
  }
  const title = scalar('title');
  const pubDate = scalar('pubDate');
  if (!title || !pubDate) return null;
  const time = Date.parse(pubDate);
  if (!Number.isFinite(time)) return null;
  return { title, description: scalar('description'), pubDate: time };
}

export function storyFromFile(path, text) {
  const file = path.split('/').pop() || '';
  const slug = file.replace(/\.mdx?$/, '');
  if (!slug || slug === file) return null;
  const parsed = parseNewsFile(text);
  if (!parsed) return null;
  return { slug, ...parsed, path };
}

/** Stories published in the last 36 hours, oldest first. A later send of the same slug is a no-op. */
export function dueStories(stories, now = Date.now()) {
  return stories
    .filter((story) => story.pubDate <= now + 60 * 60 * 1000 && now - story.pubDate <= PUSH_WINDOW_MS)
    .sort((a, b) => a.pubDate - b.pubDate)
    .slice(0, 8);
}

export function pushNoteForStory(story) {
  return {
    id: `news:${story.slug}`,
    title: story.title.slice(0, 120),
    body: (story.description || '').slice(0, 240),
    url: `/news/${story.slug}`,
  };
}

/** `path.join` rejects a URL. Callers may pass either a directory string or a file URL. */
export function newsDir(dir) {
  if (dir instanceof URL) return fileURLToPath(dir);
  return dir;
}

export function loadNewsStories(dir) {
  const root = newsDir(dir);
  const stories = [];
  for (const name of readdirSync(root)) {
    if (!/\.mdx?$/.test(name)) continue;
    const story = storyFromFile(name, readFileSync(join(root, name), 'utf8'));
    if (story) stories.push(story);
  }
  return stories;
}

export async function publishDueStories({ origin, token, stories, now, fetchImpl = fetch }) {
  if (!token) return { skipped: 'token', sent: [] };
  const due = dueStories(stories, now);
  const sent = [];
  for (const story of due) {
    const note = pushNoteForStory(story);
    const response = await fetchImpl(`${origin.replace(/\/$/, '')}/api/push/send`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(note),
    });
    sent.push({ id: note.id, status: response.status });
    if (!response.ok && response.status !== 409) {
      throw new Error(`push ${note.id} returned ${response.status}`);
    }
  }
  return { skipped: '', sent };
}

async function main() {
  const token = (process.env.PUSH_ADMIN_TOKEN || '').trim();
  const origin = process.env.PUSH_ORIGIN || 'https://bastropia.com';
  if (!token) {
    console.log('push skipped: PUSH_ADMIN_TOKEN is not set');
    return;
  }
  const stories = loadNewsStories(new URL('../src/content/news/', import.meta.url));
  const result = await publishDueStories({ origin, token, stories });
  console.log(`push checked ${result.sent.length} recent ${result.sent.length === 1 ? 'story' : 'stories'}`);
}

const invoked = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (invoked) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : 'push publish failed');
    process.exitCode = 1;
  });
}
