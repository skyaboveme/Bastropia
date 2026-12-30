import { storyAuthor } from '../data/authors.ts';
import { siteUrl } from '../data/site.ts';

export type MarkdownStory = {
  id: string;
  body?: string;
  data: {
    title: string;
    description: string;
    summary?: string;
    answer?: string;
    pubDate: Date;
    updated?: Date;
    author?: string;
    place: string;
    sourceUrl?: string;
    sourceLabel?: string;
    sources?: { name: string; url: string }[];
  };
};

function cleanBody(body: string | undefined) {
  return (body ?? '')
    .replace(/^import\s.+$/gm, '')
    .replace(/<[A-Z][A-Za-z0-9]*\b[\s\S]*?\/>/g, '')
    .replace(/<\/?[A-Z][A-Za-z0-9]*\b[^>]*>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function isoDay(date: Date) {
  return date.toISOString();
}

/** Clean Markdown for /news/<slug>.md. Facts stay as stored on the story. */
export function storyMarkdown(story: MarkdownStory) {
  const writer = storyAuthor(story.id, story.data.author);
  const canonical = new URL(`/news/${story.id}`, siteUrl).href;
  const summary = (story.data.summary || story.data.answer || story.data.description).trim();
  const sources = (story.data.sources ?? []).filter((item) => item.name.trim() && item.url.trim());
  const lines = [
    `# ${story.data.title}`,
    '',
    `- Published: ${isoDay(story.data.pubDate)}`,
    ...(story.data.updated ? [`- Updated: ${isoDay(story.data.updated)}`] : []),
    `- Author: ${writer.name}`,
    `- Place: ${story.data.place}`,
    `- Canonical: ${canonical}`,
    '',
    summary,
    '',
    cleanBody(story.body),
  ];
  if (story.data.sourceUrl) {
    lines.push('', `Source: [${story.data.sourceLabel?.trim() || 'Public source'}](${story.data.sourceUrl})`);
  }
  if (sources.length) {
    lines.push('', '## Sources', '');
    for (const item of sources) lines.push(`- [${item.name}](${item.url})`);
  }
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}
