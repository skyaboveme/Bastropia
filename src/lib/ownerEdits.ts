export const editFields = ['hours', 'phone', 'address', 'details', 'website', 'photo_url'] as const;
export type EditField = (typeof editFields)[number];
export type EditPayload = Partial<Record<EditField, string>>;

const limits: Record<EditField, number> = {
  hours: 300,
  phone: 40,
  address: 200,
  details: 1200,
  website: 300,
  photo_url: 400,
};

function oneLine(value: string, max: number) {
  return value.replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function httpUrl(value: string, max: number) {
  const text = oneLine(value, max);
  if (!text) return '';
  try {
    const url = new URL(text);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    return url.toString().slice(0, max);
  } catch {
    return '';
  }
}

export function cleanEdit(input: Record<string, string>): EditPayload {
  const next: EditPayload = {};
  for (const field of editFields) {
    const raw = input[field] ?? '';
    if (field === 'website' || field === 'photo_url') next[field] = httpUrl(raw, limits[field]);
    else if (field === 'details') next[field] = raw.replace(/\u0000/g, '').trim().slice(0, limits[field]);
    else next[field] = oneLine(raw, limits[field]);
  }
  return next;
}

export function changedFields(current: EditPayload, next: EditPayload): EditPayload {
  const diff: EditPayload = {};
  for (const field of editFields) {
    if ((next[field] || '') !== (current[field] || '')) diff[field] = next[field] || '';
  }
  return diff;
}

export function editHasChanges(diff: EditPayload) {
  return editFields.some((field) => diff[field] !== undefined);
}

/** Columns an approval may write. photo_url lands on banner_url. */
export function approvalColumns(diff: EditPayload) {
  const sets: { column: string; value: string }[] = [];
  if (diff.hours !== undefined) sets.push({ column: 'hours', value: diff.hours });
  if (diff.phone !== undefined) sets.push({ column: 'phone', value: diff.phone });
  if (diff.address !== undefined) sets.push({ column: 'address', value: diff.address });
  if (diff.details !== undefined) sets.push({ column: 'details', value: diff.details });
  if (diff.website !== undefined) sets.push({ column: 'website', value: diff.website });
  if (diff.photo_url !== undefined) sets.push({ column: 'banner_url', value: diff.photo_url });
  return sets;
}

export function approvalSql(diff: EditPayload) {
  const sets = approvalColumns(diff);
  if (!sets.length) return '';
  return `UPDATE businesses SET ${sets.map((row) => `${row.column} = ?`).join(', ')}, updated_at = ? WHERE id = ?`;
}
