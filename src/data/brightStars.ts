/** Bright stars that can clear the horizon from about 30° N. J2000 coordinates. */
export type BrightStar = {
  name: string;
  raHours: number;
  dec: number;
  magnitude: number;
  constellation: string;
  color: string;
};

export const brightStars: BrightStar[] = [
  { name: 'Sirius', raHours: 6.7525, dec: -16.7161, magnitude: -1.46, constellation: 'Canis Major', color: '#d6e4ff' },
  { name: 'Arcturus', raHours: 14.261, dec: 19.1824, magnitude: -0.05, constellation: 'Boötes', color: '#ffd0a0' },
  { name: 'Vega', raHours: 18.6156, dec: 38.7837, magnitude: 0.03, constellation: 'Lyra', color: '#e7f0ff' },
  { name: 'Capella', raHours: 5.2782, dec: 45.998, magnitude: 0.08, constellation: 'Auriga', color: '#ffe3b5' },
  { name: 'Rigel', raHours: 5.2423, dec: -8.2016, magnitude: 0.13, constellation: 'Orion', color: '#c9dcff' },
  { name: 'Procyon', raHours: 7.655, dec: 5.225, magnitude: 0.34, constellation: 'Canis Minor', color: '#fff3dc' },
  { name: 'Betelgeuse', raHours: 5.9195, dec: 7.4071, magnitude: 0.5, constellation: 'Orion', color: '#ffb07a' },
  { name: 'Altair', raHours: 19.8464, dec: 8.8683, magnitude: 0.76, constellation: 'Aquila', color: '#f4f7ff' },
  { name: 'Aldebaran', raHours: 4.5987, dec: 16.5093, magnitude: 0.85, constellation: 'Taurus', color: '#ffb088' },
  { name: 'Spica', raHours: 13.4199, dec: -11.1613, magnitude: 0.97, constellation: 'Virgo', color: '#d5e6ff' },
  { name: 'Antares', raHours: 16.4901, dec: -26.432, magnitude: 1.06, constellation: 'Scorpius', color: '#ff8a6a' },
  { name: 'Pollux', raHours: 7.7553, dec: 28.0262, magnitude: 1.14, constellation: 'Gemini', color: '#ffd2a6' },
  { name: 'Fomalhaut', raHours: 22.9608, dec: -29.6222, magnitude: 1.16, constellation: 'Piscis Austrinus', color: '#e4ecff' },
  { name: 'Deneb', raHours: 20.6905, dec: 45.2803, magnitude: 1.25, constellation: 'Cygnus', color: '#eef3ff' },
  { name: 'Regulus', raHours: 10.1395, dec: 11.9672, magnitude: 1.4, constellation: 'Leo', color: '#f3f6ff' },
  { name: 'Castor', raHours: 7.5766, dec: 31.8883, magnitude: 1.58, constellation: 'Gemini', color: '#f7f8ff' },
  { name: 'Bellatrix', raHours: 5.4188, dec: 6.3497, magnitude: 1.64, constellation: 'Orion', color: '#dce8ff' },
  { name: 'Elnath', raHours: 5.4382, dec: 28.6075, magnitude: 1.65, constellation: 'Taurus', color: '#e7eeff' },
  { name: 'Alnilam', raHours: 5.6036, dec: -1.2019, magnitude: 1.69, constellation: 'Orion', color: '#e4eeff' },
  { name: 'Alioth', raHours: 12.9004, dec: 55.9598, magnitude: 1.77, constellation: 'Ursa Major', color: '#f4f7ff' },
  { name: 'Dubhe', raHours: 11.0621, dec: 61.751, magnitude: 1.79, constellation: 'Ursa Major', color: '#ffe8c4' },
  { name: 'Mirfak', raHours: 3.4054, dec: 49.8612, magnitude: 1.79, constellation: 'Perseus', color: '#fff0d4' },
  { name: 'Alkaid', raHours: 13.7923, dec: 49.3133, magnitude: 1.86, constellation: 'Ursa Major', color: '#eef3ff' },
  { name: 'Polaris', raHours: 2.5303, dec: 89.2641, magnitude: 1.98, constellation: 'Ursa Minor', color: '#fff6dc' },
  { name: 'Alpheratz', raHours: 0.1398, dec: 29.0904, magnitude: 2.06, constellation: 'Andromeda', color: '#e8f0ff' },
];
