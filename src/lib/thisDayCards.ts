const cardFiles = import.meta.glob('../../public/images/this-day/*-card.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Story ids that have a square card at public/images/this-day/<id>-card.jpg. */
export const thisDayCardIds = new Set(
  Object.keys(cardFiles)
    .map((path) => path.match(/\/([^/]+)-card\.jpg$/)?.[1])
    .filter((id): id is string => Boolean(id)),
);
