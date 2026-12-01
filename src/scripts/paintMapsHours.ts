/** Fill "Open today" from weekly hours using America/Chicago. */
export function paintMapsHours(root: ParentNode = document) {
  const todayName = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'long' }).format(new Date());
  root.querySelectorAll('[data-hours]').forEach((node) => {
    let week: { day: string; hours: string }[] = [];
    try {
      week = JSON.parse(node.getAttribute('data-hours') || '[]');
    } catch {
      return;
    }
    const row = week.find((day) => day.day === todayName);
    const out = node.querySelector('[data-today-hours]');
    if (!row || !out || !row.hours) return;
    const text = String(row.hours).replace(/\s+/g, ' ').trim();
    out.textContent = /closed/i.test(text) ? 'Closed today' : `Open today ${text.replace(/ to /gi, '–')}`;
    if (out instanceof HTMLElement) out.hidden = false;
  });
}
