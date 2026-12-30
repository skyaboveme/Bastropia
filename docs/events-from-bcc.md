# Events from Bastrop County Calendar

Bastropia is the home for event submissions, sales, upgrades, and detail pages. Bastrop County Calendar (`https://bastropcountycalendar.com`) supplies the feed when `EVENTS_SOURCE` is `bcc`. Until then, Bastropia uses its own Markdown calendar.

## The flag

`EVENTS_SOURCE` in `wrangler.jsonc` is `local` or `bcc`. The default is `local`, so this can ship before `GET /api/public/events` is live.

- `local` reads `src/content/events`.
- `bcc` reads KV key `bcc:events`. The 15-minute cron in `src/worker.ts` fetches `https://bastropcountycalendar.com/api/public/events?from=&to=&since=` and stores a successful response. A failed fetch, or a body that is not an `events` array, leaves the last good copy in place. When the flag is `bcc` and KV has no usable copy, pages use the local collection. Desk listings whose `sourceUrl` is a Bastropia `/news/` story are added when the feed has no matching event, so a verified date from a published story can appear before the county calendar lists it.

Server-rendered pages read the worker variable on each request. Static story pages bake the calendar at build time. `npm run build` compiles `EVENTS_SOURCE` into the build and, when `BCC_EVENTS_FIXTURE` is set, inlines that JSON so the prerender sandbox can read it. Otherwise the build uses `wrangler.jsonc`. A `bcc` build with no fixture fetches the public feed once while rendering static pages, because KV is empty in that sandbox. If that fetch fails, those pages keep the local calendar. Do not set `BCC_EVENTS_FIXTURE` on a production deploy. Server-rendered pages still read the worker variable on each request, and an empty KV there falls back to the local collection without calling the feed.

A build can use a fixture instead of KV:

```sh
EVENTS_SOURCE=bcc BCC_EVENTS_FIXTURE=scripts/fixtures/bcc-events.json npm run build
```

## Flip it

1. Confirm the public feed is deployed. `curl -fsS 'https://bastropcountycalendar.com/api/public/events?from=&to=&since='` should return an `events` array.
2. Leave the flag on `local` through one cron run after that deploy so `bcc:events` is filled. The cron fetches in either mode.
3. Set `vars.EVENTS_SOURCE` to `"bcc"` in `wrangler.jsonc`.
4. Deploy that commit from `main` with `npm run deploy`. That builds, then runs `wrangler deploy`. Do not deploy a bot branch.
5. Check `/events`, a town page, and an old `/events/[id]` address. The listing stays on Bastropia at `/events/{id}`. A Bastrop County Calendar slug that is not the id 301s to that Bastropia id. An unmatched upcoming desk listing 301s to `/events?date=YYYY-MM-DD`. An unmatched past desk listing 301s to `/events`. `/ics/[id]` uses the same rule.

The match is the calendar URL against the listing `sourceUrl`, then the slug (including a local id that is the slug plus `-YYYY-MM-DD`), then the same title and date.

To switch back, set the variable to `local` and deploy again. The KV copy can stay.

## What `bcc` changes

- Event cards, search, the RSS feed, and `llms-full.txt` link to `/events/{id}` on Bastropia. The calendar stays the feed.
- Detail pages, ItemList schema, and Event schema use those Bastropia URLs. The canonical is the Bastropia path.
- Indexable upcoming event URLs are in `sitemap-events.xml` and the HTML sitemap.
- `/submit` posts to `/api/intake`. `/upgrade` keeps the listing picker and the prices in `src/data/commerce.ts`: Spotlight $19.95 / 30 days, Featured $45 / 30 days, Lost Pines $75/month. Pay links send `client_reference_id` for the selected event.

`categoryKey` maps onto `src/data/taxonomy.ts`. `civic` becomes `government`. `faith` and any other unknown key become `community`. An unknown town becomes `Countywide`. A tier of `sponsored` or `premium`, the featured flag, or pinned becomes `featured`. A tier named `featured` with neither flag becomes `spotlight`. `free` and anything else becomes `community`.

Add-an-event links go to `/submit`. The credit line says full details are on Bastropia and that Bastrop County Calendar supplies the feed.

## Retire the scout later

Do not delete `src/content/events` or `scripts/event-scout.mjs` when the flag flips. Old `/events/[id]` addresses still match those files.

After the flag has been `bcc` and the redirects look right:

1. Unload the launchd job. The label is `com.bastropia.event-scout` and the plist is `scripts/com.bastropia.event-scout.plist`. It runs `scripts/run-scout.sh` every day at 7:15 AM.
2. Stop merging `bot/events-inbox`. The scout keeps that one pull request. Close it when nothing new should be written into `src/content/events`.
3. Leave the Markdown files in place. They are how an old URL still finds a slug or a title and date. Removing them turns unmatched old URLs into 404s.
4. Delete the scout, the plist, and `src/content/events` only in a later change, once those redirects are no longer needed.
