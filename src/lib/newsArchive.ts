/** Desk stories per crawlable archive page. */
export const NEWS_PAGE_SIZE = 24;

export function newsPageCount(total: number) {
  if (total <= 0) return 1;
  return Math.ceil(total / NEWS_PAGE_SIZE);
}

export function newsPageItems<T>(items: T[], page: number): T[] {
  const safe = Number.isInteger(page) && page > 0 ? page : 1;
  const start = (safe - 1) * NEWS_PAGE_SIZE;
  return items.slice(start, start + NEWS_PAGE_SIZE);
}

/** Archive pages after the first. Page 1 is /news. */
export function newsArchivePaths(total: number) {
  const pages = newsPageCount(total);
  const paths: string[] = [];
  for (let page = 2; page <= pages; page += 1) paths.push(`/news/page/${page}`);
  return paths;
}

export function newsPageTitle(page: number) {
  return page ? `News, page ${page}` : 'News page not found';
}

export function newsPageDescription(page: number) {
  if (!page) return 'That news page is not filed. The story list starts on the news page.';
  return `Page ${page} of older Bastrop County desk stories, so every story stays a few clicks from the front page.`;
}
