/** Official Nextdoor ShareKit URL. source and body are required. */
export function nextdoorShareHref(pageUrl: string, title: string) {
  const body = `${title.trim()} ${pageUrl.trim()}`.trim();
  const params = new URLSearchParams({
    source: 'bastropia',
    body,
  });
  return `https://nextdoor.com/sharekit/?${params.toString()}`;
}
