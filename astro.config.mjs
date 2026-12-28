// @ts-check
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';
import { readLatestGas } from './src/lib/gasFile.mjs';
import { guideSectionPlugin } from './src/lib/guideSections.mjs';
import { storySubheadPlugin } from './src/lib/storySubhead.mjs';

const site = 'https://bastropia.com';
const eventsSourceBuild = process.env.EVENTS_SOURCE === 'bcc' || process.env.EVENTS_SOURCE === 'local' ? process.env.EVENTS_SOURCE : '';
// Inlined so the Cloudflare prerender sandbox can see a mocked feed. Leave unset for a real deploy.
const bccFixtureJson = process.env.BCC_EVENTS_FIXTURE ? readFileSync(resolve(process.env.BCC_EVENTS_FIXTURE), 'utf8') : '';
// Newest weekday GasBuddy snapshot, written as a normal module so the dev worker
// and the production bundle both import it. The markdown file stays the source.
const latestGas = readLatestGas(resolve('./src/data/gas-prices'));
const gasModulePath = resolve('./src/generated/gasLatest.ts');
const gasModule = `export const gasDate = ${JSON.stringify(latestGas.date)};\nexport const gasMarkdown = ${JSON.stringify(latestGas.markdown)};\n`;
if (!existsSync(gasModulePath) || readFileSync(gasModulePath, 'utf8') !== gasModule) {
  mkdirSync(dirname(gasModulePath), { recursive: true });
  writeFileSync(gasModulePath, gasModule);
}
// Texas Lottery numbers and jackpots, fetched from texaslottery.com once per
// build and merged over src/data/lottery-fallback.json. A failed or slow fetch
// keeps the fallback, so the build never stops here. The worker cron refreshes
// the KV copy between deploys. LOTTERY_OFFLINE=1 skips the network.
const lotteryFallback = JSON.parse(readFileSync(resolve('./src/data/lottery-fallback.json'), 'utf8'));
const lotteryModulePath = resolve('./src/generated/lotteryLatest.json');
let lotteryBuilt = lotteryFallback;
if (!process.env.LOTTERY_OFFLINE) {
  try {
    const { loadLotterySnapshot } = await import('./src/lib/lottery.ts');
    lotteryBuilt = await loadLotterySnapshot(lotteryFallback, fetch, { timeoutMs: 12_000 });
  } catch (error) {
    console.warn('[lottery] build fetch failed, using the fallback snapshot', error);
  }
}
mkdirSync(dirname(lotteryModulePath), { recursive: true });
writeFileSync(lotteryModulePath, `${JSON.stringify(lotteryBuilt)}\n`);

// https://astro.build/config
export default defineConfig({
  site,
  vite: {
    define: {
      __EVENTS_SOURCE_BUILD__: JSON.stringify(eventsSourceBuild),
      __BCC_EVENTS_FIXTURE_JSON__: JSON.stringify(bccFixtureJson),
    },
  },
  output: 'static',
  adapter: cloudflare({
    imageService: 'passthrough',
    platformProxy: { enabled: true },
  }),
  markdown: {
    processor: satteri({ hastPlugins: [guideSectionPlugin, storySubheadPlugin] }),
  },
  integrations: [mdx()],
  // Keep a real space between inline elements. Astro 7's default is JSX-style.
  compressHTML: true,
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  redirects: {
    '/events/submit': '/submit',
    '/live': '/videos',
    '/BarronHomes': '/barron',
    '/barronhomes': '/barron',
    '/StringPrairieHeatingandAir': '/stringprairie',
    '/stringprairieheatingandair': '/stringprairie',
    '/BarefootFlowerFarms': '/barefoot',
    '/barefootflowerfarms': '/barefoot',
    '/LostPinesToyota': '/lostpines',
    '/lostpinestoyota': '/lostpines',
    '/RosaTexLandscaping': '/rosatex',
    '/rosatexlandscaping': '/rosatex',
    '/602Brewing': '/602',
    '/602brewing': '/602',
    '/602-brewing-company': '/602',
    '/news/smithville-vietnam-veterans-honor-flight-austin-memories': '/news',
    '/news/bastrop-county-judge-executive-assistant-restructured-dock-jackson': '/news',
    '/ZmVhdHVyZW': '/featured-special',
  },
});
