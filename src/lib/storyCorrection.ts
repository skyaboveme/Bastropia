/** Optional dated correction shown on a story. */
export function storyCorrection(data: {
  correction?: string;
  correctionDate?: Date;
  updated?: Date;
  pubDate: Date;
}) {
  const note = data.correction?.trim();
  if (!note) return undefined;
  return {
    note,
    date: data.correctionDate ?? data.updated ?? data.pubDate,
  };
}
