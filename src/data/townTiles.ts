/** Backgrounds for the homepage By town tiles. Photos are ones the site already uses. */
export const townTiles: Record<string, { image?: string; credit?: string; color: string }> = {
  Bastrop: {
    image: '/images/header/bastrop-main.webp',
    credit: 'Bastropia photo of downtown Bastrop',
    color: '#16382c',
  },
  Elgin: { color: '#3e5344' },
  Smithville: {
    image: '/images/header/smithville.webp',
    credit: 'Bastropia photo of Smithville',
    color: '#1d4034',
  },
  'Cedar Creek': {
    image: '/images/header/lost-pines.webp',
    credit: 'Bastropia photo of Lost Pines, near Cedar Creek',
    color: '#214536',
  },
  McDade: { color: '#2c4a3c' },
  Paige: { color: '#3a4e38' },
  Rosanky: { color: '#243f36' },
  'Red Rock': { color: '#4a3f38' },
  Wyldwood: { color: '#2a4638' },
  Dale: { color: '#3d4a36' },
  'Camp Swift': { color: '#314838' },
};

export function townTile(city: string) {
  return townTiles[city] ?? { color: '#1f4d3a' };
}
