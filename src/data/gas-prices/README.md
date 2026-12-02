# County gas prices

Bastropia Reporter writes a new snapshot on weekday mornings:

`src/data/gas-prices/YYYY-MM-DD.md`

Use the same layout as `2026-11-29.md`. No weekend file. No scraper, and no live GasBuddy fetch. Do not invent a price. Copy the station, the price, the cash label, and the reported time as GasBuddy showed them.

The build reads the newest valid `YYYY-MM-DD.md` in this folder. Older files can stay. `README.md` and any other name are ignored. A file whose date is not a real calendar day is ignored.

That file feeds three places:

- `/gas`
- the Lowest gas card on the county strip
- the Fuel lead on `/metrics`

The card is the lowest regular price that is not marked cash. Regular unleaded is the price when the line does not name another grade. A cash price stays on `/gas`, labeled cash, and is not the card. If every priced line is cash, the card is that cash price and the detail starts with `Cash`. The "Suggested now-card" line in the file is a note for the reporter. The site derives the card from the station lines instead.

Drop in the next file and rebuild (`npm run build`, or the usual publish). Restart `astro dev` after adding a file so the dev server picks it up. There is no daily job in this repo.

Starting dev or a build copies the newest file to `src/generated/gasLatest.ts`. That module is generated. Do not edit it. It is gitignored.
