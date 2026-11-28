/** The box at the top of a story. Written fields win. Sentences are copied from the story, never invented. */

export function firstSentences(markdown: string, count = 3) {
  const plain = markdown
    .replace(/^\uFEFF/, '')
    .replace(/^import .+$/gm, '')
    .replace(/<[^>\n]+>/g, ' ')
    .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)]\([^)]*\)/g, '$1')
    .replace(/[*_#>`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return '';
  const parts = plain.match(/[^.!?]+[.!?]+(?:\s|$)/g);
  if (!parts) return plain;
  return parts.slice(0, count).join(' ').replace(/\s+/g, ' ').trim();
}

export function storyBlurb(input: { summary?: string; description?: string; body?: string; keyFacts?: string[] }) {
  const summary = input.summary?.trim();
  if (summary) return { points: [] as string[], text: summary };
  const points = (input.keyFacts ?? []).map((item) => item.trim()).filter(Boolean);
  if (points.length) return { points, text: '' };
  const description = input.description?.trim();
  if (description) return { points: [] as string[], text: description };
  return { points: [] as string[], text: firstSentences(input.body ?? '') };
}
