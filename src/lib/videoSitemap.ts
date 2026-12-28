import { isVideoId, videoEmbed } from './dailyVideoFeed.ts';
import { xmlEscape } from './crawlSitemap.ts';
import { siteUrl } from '../data/site.ts';

export type VideoSitemapItem = {
  pagePath: string;
  title: string;
  description: string;
  thumbnail: string;
  publicationDate: Date;
  youtubeId?: string;
  contentUrl?: string;
  durationSeconds?: number;
};

function absolute(path: string) {
  return new URL(path, siteUrl).toString();
}

function iso(date: Date) {
  return date.toISOString();
}

/** Google video sitemap. Each row needs a title, description, thumbnail, and a player or file URL. */
export function renderVideoSitemap(items: VideoSitemapItem[]) {
  const rows = items
    .filter((item) => item.title.trim() && item.description.trim() && item.thumbnail.trim())
    .filter((item) => (item.youtubeId && isVideoId(item.youtubeId)) || Boolean(item.contentUrl))
    .map((item) => {
      const loc = xmlEscape(absolute(item.pagePath));
      const thumb = xmlEscape(item.thumbnail.startsWith('http') ? item.thumbnail : absolute(item.thumbnail));
      const player = item.youtubeId && isVideoId(item.youtubeId) ? xmlEscape(videoEmbed(item.youtubeId)) : '';
      const content = item.contentUrl ? xmlEscape(item.contentUrl) : '';
      const duration =
        item.durationSeconds && item.durationSeconds > 0 ? `\n      <video:duration>${Math.round(item.durationSeconds)}</video:duration>` : '';
      return `  <url>
    <loc>${loc}</loc>
    <video:video>
      <video:thumbnail_loc>${thumb}</video:thumbnail_loc>
      <video:title>${xmlEscape(item.title.trim())}</video:title>
      <video:description>${xmlEscape(item.description.trim())}</video:description>
      ${content ? `<video:content_loc>${content}</video:content_loc>` : ''}
      ${player ? `<video:player_loc>${player}</video:player_loc>` : ''}
      ${duration}
      <video:publication_date>${iso(item.publicationDate)}</video:publication_date>
      <video:family_friendly>yes</video:family_friendly>
    </video:video>
  </url>`;
    });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${rows.join('\n')}
</urlset>
`;
}
