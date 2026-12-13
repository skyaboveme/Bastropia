/** Annual meteor showers. Peak is the typical night, month 1–12. */
export type MeteorShower = {
  name: string;
  month: number;
  day: number;
  zhr: number;
  radiant: string;
  note: string;
};

export const meteorShowers: MeteorShower[] = [
  { name: 'Quadrantids', month: 1, day: 3, zhr: 80, radiant: 'Boötes', note: 'Sharp peak. A dark hour after midnight is the useful window.' },
  { name: 'Lyrids', month: 4, day: 22, zhr: 18, radiant: 'Lyra', note: 'A brief spring shower. The radiant is near Vega.' },
  { name: 'Eta Aquariids', month: 5, day: 6, zhr: 50, radiant: 'Aquarius', note: 'Best in the hour before dawn, low in the east.' },
  { name: 'Delta Aquariids', month: 7, day: 30, zhr: 25, radiant: 'Aquarius', note: 'A southern radiant. Look after midnight.' },
  { name: 'Perseids', month: 8, day: 12, zhr: 100, radiant: 'Perseus', note: 'The reliable August shower. After midnight is better.' },
  { name: 'Orionids', month: 10, day: 21, zhr: 20, radiant: 'Orion', note: 'Halley dust. The radiant rises late.' },
  { name: 'Southern Taurids', month: 11, day: 5, zhr: 5, radiant: 'Taurus', note: 'Few meteors, sometimes a bright fireball.' },
  { name: 'Leonids', month: 11, day: 17, zhr: 15, radiant: 'Leo', note: 'Fast meteors after midnight.' },
  { name: 'Geminids', month: 12, day: 14, zhr: 150, radiant: 'Gemini', note: 'The richest annual shower. Gemini is up by mid-evening.' },
  { name: 'Ursids', month: 12, day: 22, zhr: 10, radiant: 'Ursa Minor', note: 'A short shower near the north star.' },
];

export function nextShowerDate(shower: MeteorShower, from: Date) {
  const year = from.getUTCFullYear();
  const candidates = [year - 1, year, year + 1].map((item) => Date.UTC(item, shower.month - 1, shower.day, 18, 0, 0));
  const upcoming = candidates.map((ms) => new Date(ms)).filter((date) => date.getTime() >= from.getTime() - 18 * 60 * 60 * 1000);
  upcoming.sort((a, b) => a.getTime() - b.getTime());
  return upcoming[0];
}

export function showersWithin(from: Date, days: number) {
  const end = from.getTime() + days * 24 * 60 * 60 * 1000;
  return meteorShowers
    .map((shower) => ({ shower, peak: nextShowerDate(shower, from) }))
    .filter((item) => item.peak.getTime() >= from.getTime() - 18 * 60 * 60 * 1000 && item.peak.getTime() <= end)
    .sort((a, b) => a.peak.getTime() - b.peak.getTime());
}
