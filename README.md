# Bastropia

Community desk for Bastrop County, Texas. Built with Astro 7.

The site lists events, news, weather, burn-ban status, public-meeting links, and local government contacts. Neighbors can submit a listing, upgrade that listing, or reserve a labeled ad. The Facebook page is [facebook.com/bastropia](https://www.facebook.com/bastropia).

Bastropia is not the county, a city, or an emergency service. Call 911 in an emergency.

## Run it

Node.js 22.23.4 or newer:

```sh
npm install
npm run dev
```

Open http://localhost:4321. The publisher desk is http://localhost:4321/desk.

```sh
npm run build
npm run preview
```

The build uses the Node adapter so the desk, weather, and order forms keep working after `preview`.

## Add a partner page

Partner pages are the paid branded pages. Published ones live at a short address such as `bastropia.com/barron`. The older long address redirects there.

1. Add the business facts in `src/data/businesses.ts`. Use only the phone, address, hours, photos, and quotes the business published. Do not invent reviews.
2. Add `{ vanity, legacySlug }` to `partnerRoutes` in `src/data/partners.ts`. `vanity` is the public slug (`barron`). `legacySlug` is the `slug` in `businesses.ts`.
3. Optional specials go in `src/data/listingSpecials.ts` under that vanity slug (`title`, `description`, optional `price`, `validThrough`, and `image`).
4. `npm run build` checks the vanity against existing pages and fails if it collides.

`example-partner` is a fictional Example Cafe template with `draft: true`. Production builds do not serve it. `astro dev` renders it at `/example-partner`.

## Publish a listing

Submissions are saved in Cloudflare KV (`SESSION`) and reviewed on `/desk`. Desk forms also email Formspree as a backup copy. To put a listing on the public calendar, add a Markdown file in `src/content/events/`. The desk prints a starter file for each submission. News goes in `src/content/news/`. The Reporter format, including `stats` cards for the story infographic and the `answer` / `answerQuestion` box, is in [docs/news-format.md](docs/news-format.md). Every new story should include both answer fields. A story that needs an in-body stat box or a side note is an `.mdx` file and uses `StatBox`. The comment at the top of `src/components/StatBox.astro` shows both variants. Public-notice summaries go in `src/content/updates/`. Social highlights go in `src/content/social/`, and each one is a page at `/social/<id>`. `/groups` and `/social` redirect to the front page.

## Coming to Bastrop

`/coming-to-bastrop` is the running list of restaurants, stores, and construction. The rows live in `src/data/comingToBastrop.ts`. The page sorts by `updated`, newest first.

When the daily news package reports a new place, or a date or status change for one already on the list:

1. Add or edit one object in `comingItems`. Use only facts already in that day’s story or in the public source the story cites.
2. Set `category` to `restaurant`, `retail`, `construction`, or `other`.
3. Set `status` to `announced`, `under construction`, `opening soon`, `open now`, or `reopened`.
4. Put the address or area in `area`, the reported date in `when`, and one sentence in `summary`.
5. Set `sourceUrl` to the public source, `story` to the Bastropia story path, and `updated` to the story date (`YYYY-MM-DD`).
6. Do not add a place that is not in a story. Leave the list short.

The homepage card shows the three newest upcoming rows: Announced, Under construction, or Opening soon. Open now and Reopened rows stay on the tracker under Already open.

## Event scout

`npm run scout` reads the City of Elgin calendar, the City of Smithville calendar, the Bastrop County calendar, Bastrop EDC, Explore Bastrop County, and AllEvents Paige. It skips county holidays, staff paydays, events that have already passed, and anything already on the site (matched by slug and by title, date, and venue). When a city listing has its own poster, the scout saves that photo and the event page shows it. Listings with no poster stay text only. A real run resets one branch, `bot/events-inbox`, onto `main` and updates that pull request. It opens nothing when there is nothing new. `npm run scout -- --dry-run` prints the list without writing files or opening a pull request.

On this Mac it also runs by itself every day at 7:15 AM, through `scripts/com.bastropia.event-scout.plist`. The Mac can be asleep. It runs when the Mac wakes. A log is written to `data/scout/launchd.log`.

A Grok skill at `.grok/skills/event-scout/SKILL.md` runs the same scout. The bot only posts an event that was on one of those public calendars.

## Burn ban

`src/data/burnBan.ts` is the status shown in the header. The county page is the order. The masthead says “No burn ban” or “Ban in effect” when `checked` is within the last three days, and “Not confirmed” after that. It never says a bare “Burn.”

A GitHub Action (`.github/workflows/burn-ban.yml`) reads [the county outdoor burning page](https://www.bastropcounty.gov/page/em.outdoor_burning) every morning and the [Texas A&M Forest Service burn-ban layer](https://gis.tfs.tamu.edu/arcgis/rest/services/EOC/BurnBan/FeatureServer/0). It updates `checked`, and `inEffect` when needed, only when the county status sentence is exact and the Forest Service flag agrees. `node scripts/check-burn-ban.mjs` prints that reading. `node scripts/check-burn-ban.mjs --write` updates the files. If the sentence changes or the two sources disagree, the action leaves the files alone and the masthead goes stale on purpose. The 15-minute alert cron still compares the status that was deployed. It does not scrape the county page.


## Free business listings

Neighbors submit at `/businesses/submit`. Rows land in the Cloudflare D1 database `bastropia-businesses`. You approve them at `/desk/businesses` and set a username and password. The owner signs in at `/business` to edit the listing, see views and clicks, and add specials or events. Live listings show on `/businesses` and in site search. A county specials page waits until there are enough specials.

## Ads and upgrades

- `/advertise` reserves a weekly placement. Prices are calculated on the server.
- `/upgrade` requests Spotlight ($19.95 / 30 days), Featured ($45 / 30 days), or Lost Pines ($75/month) on a listing that is already published.
- Nothing is charged on the form. After you invoice and get paid, open `/desk` and place the ad or apply the upgrade. That writes sponsors and upgrades into Cloudflare KV, and the live pages pick them up.

Set `BASTROPIA_DESK_KEY` before the site is on a public server. Without it, the desk only answers on localhost.

## Status alerts

`/alerts` tags the address in Kit and stores the list in KV. A Worker cron every 15 minutes compares burn ban, school, power, and road status. On a change it emails matching subscribers through Resend (`RESEND_API_KEY`, optional `RESEND_FROM`). Phone numbers are stored for a later text path. SMS is not sent yet.

Government pages and the burn-ban page do not carry ads.

## Weather

Conditions come from Open-Meteo for Bastrop, Elgin, Smithville, Cedar Creek, and McDade. County alerts come from the National Weather Service zone `TXC021`.
