import { statSync } from 'node:fs';
import { join } from 'node:path';
import type { CollectionEntry } from 'astro:content';
import { storyAuthor } from '../data/authors.ts';
import { newsroomEmail, siteUrl } from '../data/site.ts';
import { imageSize } from './imageSize.ts';
import { articleImage } from './schema.ts';
import { feedTowns } from './storyFeeds.ts';

export { feedTowns };

export function escapeXml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function cdata(value: string) {
  return value.replace(/]]>/g, ']] >');
}

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function absoluteUrl(value: string) {
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/')) return new URL(value, siteUrl).toString();
  return value;
}

function inline(raw: string) {
  const tokens: string[] = [];
  const hold = (html: string) => {
    tokens.push(html);
    return `\u0000${tokens.length - 1}\u0000`;
  };
  let text = raw.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_match, alt: string, src: string) =>
    hold(`<img src="${escapeHtml(absoluteUrl(src))}" alt="${escapeHtml(alt)}" />`),
  );
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, label: string, href: string) =>
    hold(`<a href="${escapeHtml(absoluteUrl(href))}">${escapeHtml(label)}</a>`),
  );
  text = escapeHtml(text);
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
  return text.replace(/\u0000(\d+)\u0000/g, (_match, index: string) => tokens[Number(index)] ?? '');
}

/** Markdown and MDX body to the HTML Apple News reads in content:encoded. Components are dropped. */
export function markdownToHtml(markdown: string) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: string[] = [];
  let i = 0;
  const isJsx = (line: string) => /^\s*<\/?[A-Z][\w.]*/.test(line);
  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith('import ') || trimmed.startsWith('export ')) {
      i += 1;
      continue;
    }
    if (isJsx(trimmed)) {
      if (!/\/>\s*$/.test(trimmed) && !/^<\/[A-Z]/.test(trimmed)) {
        i += 1;
        while (i < lines.length && !/\/>\s*$/.test(lines[i].trim()) && !/^<\/[A-Z]/.test(lines[i].trim())) i += 1;
      }
      i += 1;
      continue;
    }
    if (trimmed.startsWith('```')) {
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        code.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(`<pre>${escapeHtml(code.join('\n'))}</pre>`);
      continue;
    }
    const heading = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (heading) {
      const level = heading[1].length;
      blocks.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(`<li>${inline(lines[i].trim().replace(/^[-*]\s+/, ''))}</li>`);
        i += 1;
      }
      blocks.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${inline(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
        i += 1;
      }
      blocks.push(`<ol>${items.join('')}</ol>`);
      continue;
    }
    const para = [trimmed];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,6})\s+/.test(lines[i].trim()) &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('```') &&
      !isJsx(lines[i].trim()) &&
      !lines[i].trim().startsWith('import ')
    ) {
      para.push(lines[i].trim());
      i += 1;
    }
    blocks.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return blocks.join('');
}

export function xmlWellFormed(xml: string) {
  const stripped = xml.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '').replace(/<\?[\s\S]*?\?>/g, '');
  const tags = [...stripped.matchAll(/<\/?([A-Za-z0-9:-]+)(\s[^>]*?)?\s*\/?>/g)];
  const stack: string[] = [];
  for (const tag of tags) {
    const raw = tag[0];
    const name = tag[1];
    if (raw.startsWith('</')) {
      if (stack.pop() !== name) return false;
    } else if (!raw.endsWith('/>')) stack.push(name);
  }
  return stack.length === 0;
}

function mime(path: string) {
  const ext = path.split('.').pop()?.toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  return 'image/jpeg';
}

function fileLength(publicPath: string) {
  if (!publicPath.startsWith('/') || publicPath.includes('..')) return 0;
  try {
    return statSync(join(process.cwd(), 'public', publicPath.slice(1))).size;
  } catch {
    return 0;
  }
}

export type RssItem = {
  title: string;
  link: string;
  description: string;
  html: string;
  date: Date;
  author: string;
  categories: string[];
  imageUrl: string;
  imageType: string;
  imageLength: number;
  width?: number;
  height?: number;
};

export function renderNewsRss(
  channel: { title: string; link: string; self: string; description: string },
  items: RssItem[],
) {
  const last = items[0]?.date ?? new Date(0);
  const body = items
    .map((item) => {
      const categories = [...new Set(item.categories.map((category) => category.trim()).filter(Boolean))]
        .map((category) => `<category>${escapeXml(category)}</category>`)
        .join('');
      const size = `${item.width ? ` width="${item.width}"` : ''}${item.height ? ` height="${item.height}"` : ''}`;
      const media = `<media:content url="${escapeXml(item.imageUrl)}" medium="image" type="${escapeXml(item.imageType)}"${size} />`;
      const enclosure = `<enclosure url="${escapeXml(item.imageUrl)}" length="${item.imageLength}" type="${escapeXml(item.imageType)}" />`;
      return `<item><title><![CDATA[${cdata(item.title)}]]></title><link>${escapeXml(item.link)}</link><guid isPermaLink="true">${escapeXml(item.link)}</guid><pubDate>${item.date.toUTCString()}</pubDate><author>${escapeXml(`${newsroomEmail} (${item.author})`)}</author><dc:creator><![CDATA[${cdata(item.author)}]]></dc:creator>${categories}<description><![CDATA[${cdata(item.description)}]]></description><content:encoded><![CDATA[${cdata(item.html)}]]></content:encoded>${enclosure}${media}</item>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title><![CDATA[${cdata(channel.title)}]]></title><link>${escapeXml(channel.link)}</link><atom:link href="${escapeXml(channel.self)}" rel="self" type="application/rss+xml" /><description><![CDATA[${cdata(channel.description)}]]></description><language>en-us</language><lastBuildDate>${last.toUTCString()}</lastBuildDate>${body}</channel></rss>`;
}

function storyHtml(story: CollectionEntry<'news'>) {
  const body = (story as { body?: string }).body ?? '';
  const html = markdownToHtml(body);
  if (html) return html;
  return `<p>${escapeHtml(story.data.description)}</p>`;
}

export function storyToRssItem(story: CollectionEntry<'news'>): RssItem {
  const photo = story.data.image ? imageSize(story.data.image) : undefined;
  const share = articleImage(story.data.image, photo);
  const categories = [story.data.place, ...(story.data.tags ?? [])];
  return {
    title: story.data.title,
    link: new URL(`/news/${story.id}`, siteUrl).toString(),
    description: story.data.description,
    html: storyHtml(story),
    date: story.data.pubDate,
    author: storyAuthor(story.id, story.data.author).name,
    categories,
    imageUrl: new URL(share.path, siteUrl).toString(),
    imageType: mime(share.path),
    imageLength: fileLength(share.path),
    width: share.width,
    height: share.height,
  };
}

export function ownStoryRss(
  stories: CollectionEntry<'news'>[],
  channel: { title: string; link: string; self: string; description: string },
) {
  const items = stories
    .slice()
    .sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime() || (a.id < b.id ? -1 : 1))
    .slice(0, 40)
    .map(storyToRssItem);
  return renderNewsRss(channel, items);
}
