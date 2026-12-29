#!/usr/bin/env node
/**
 * Rasterize the Featured on Bastropia SVGs to 1x and 2x PNGs.
 * Requires @resvg/resvg-js while generating; the committed PNGs are what the site serves.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'public/badge');

const badges = [
  { svg: 'featured-on-bastropia.svg', width: 240, height: 80 },
  { svg: 'featured-on-bastropia-dark.svg', width: 240, height: 80 },
  { svg: 'featured-on-bastropia-square.svg', width: 125, height: 125 },
  { svg: 'featured-on-bastropia-square-dark.svg', width: 125, height: 125 },
];

for (const badge of badges) {
  const svg = readFileSync(join(dir, badge.svg));
  for (const scale of [1, 2]) {
    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: badge.width * scale },
      font: { loadSystemFonts: false },
    });
    const png = resvg.render().asPng();
    const stem = badge.svg.replace(/\.svg$/, '');
    const name = scale === 1 ? `${stem}.png` : `${stem}@2x.png`;
    writeFileSync(join(dir, name), png);
    console.log(`wrote public/badge/${name}`);
  }
}
