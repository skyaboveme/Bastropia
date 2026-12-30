# News story format

Stories live in `src/content/news/` as `.md` or `.mdx`. The story page turns the top of the story into an infographic: headline, dek, photo, then a grid of stat cards, then the article in a narrow column. Put `stats` on every story that has a count, dollar figure, percent, or date worth pulling out. Use only figures that are already in the story. Do not calculate a new number.

`keyFacts` still belongs on the story. Those sentences are the NewsArticle abstract. If `stats` is omitted, the page builds the cards from `keyFacts` instead.

## Frontmatter

```yaml
---
title: "Headline"
description: "Dek. One or two sentences."
# Every new story should include both. Two or three plain sentences that answer the question.
# answerQuestion: "Is the Bastrop Whataburger open?"
# answer: "Yes. It reopened Tuesday, Dec. 8, 2026, at 11 a.m. The restaurant is at 401 TX-71 in Bastrop."
pubDate: 2026-11-22T06:00:00-06:00
# updated: 2026-11-23T09:00:00-06:00 # set when a fact is corrected. The page shows Updated.
# correction: "The earlier story said the vote was 4-1. The minutes show 3-2."
# correctionDate: 2026-11-23T09:00:00-06:00 # optional. Falls back to updated, then pubDate.
# A correction note is optional. When `correction` is set, the story shows a dated note. Do not invent a correction.
place: Bastrop County
author: ben-caxton # optional. Omit it and bastropia-daily-* is Michael Smith; every other story is Ben Caxton.
# author: larry-duke is valid for local event stories and government stories (commissioners court, city council, school board, agendas, elections, taxes, public-body decisions). Daily stays Michael Smith. Weather, sports, business, crime, and the history feature stay Ben Caxton unless the story itself is an event or government story.
# author: anne covers the weekend (WeekEnd and this-weekend stories).
# author: dorcas covers weather.
# author: dawn-ardent is Dawn Ardent, Government Reporter, for county, city, school board, election, and public-notice stories.
keyFacts:
  - "One sentence a reader can use without the rest of the story."
stats:
  - value: "1,590"
    label: "local Starlink workers"
    note: "SpaceX told county commissioners in May 2026."
    source: "Elgin Courier"
  - value: "$338.2 million"
    label: "taxable value in 2025"
    note: "2.2% of the county total."
    source: "Bastrop County FY2025 financial report"
  - value: "Feb. 2, 2026"
    label: "xAI merged into SpaceX"
    note: "Now SpaceXAI. X is part of it."
sourceUrl: https://example.com/story
sourceLabel: Elgin Courier
image: /images/news/<slug>.jpg
imageAlt: "What the photo shows."
imageCredit: "Photo credit and license."
# video:
#   youtube: abcdefghijk # 11-character YouTube id
#   vertical: true # Shorts. 9:16, about 360px wide.
#   title: "Player title"
#   heading: "Watch: the story in 60 seconds"
#   caption: "AI-generated narration. Photos credited on screen."
# Hosted reel instead of YouTube:
# video:
#   mp4: https://media.bastropia.com/shows/story-videos/example-reel.mp4
#   poster: https://media.bastropia.com/posters/story-videos/example.jpg
#   durationSeconds: 44
#   vertical: true
#   title: "Player title"
tags:
  - business
---
```

## `answer` and `answerQuestion`

Every new story should include both fields. `answerQuestion` is the question a reader would type. `answer` is two or three plain sentences that answer it, using only facts that are also in the story. Do not invent a number, an address, or hours.

When both are present, the story page shows a box under the headline, above the photo and the body, and adds that question and answer to the page’s FAQPage JSON-LD. A story that omits either field builds and renders as it does now. `answer` alone still becomes the lede.

## `stats`

`stats` is an optional list of up to 8 cards. Each card has:

| Field | Required | What to write |
|---|---|---|
| `value` | yes | The big figure, copied from the story. A count (`1,590`), money (`$338.2 million`), percent (`2.2%`), date (`Feb. 2, 2026`), or a short fact with no number (`Travis County`). |
| `label` | yes | A few words under the figure. `local Starlink workers`, not a full sentence. |
| `note` | no | One line of context. Another figure from the same sentence can live here. |
| `source` | no | The publication or document the figure comes from. A name, not a sentence. |

Quote any value that contains `:`, `$`, or `%`.

A fact with no number can still be a card. Use the short phrase as `value` and the rest as `label`, the way the Musk story uses `Travis County` / `Giga Texas and Neuralink`.

When `stats` is absent, the page reads `keyFacts` and pulls the leading money amount, percent, count, or date out of each sentence. A fact with no number becomes a short chip. That fallback is a backup. Hand-written `stats` are the version to ship.

## `status` and `atAGlance`

Optional on government and civic stories. `status` is a short label already supported by the story, such as `Proposed`, `Approved`, `Adopted`, `Under Review`, or `Bids Open`. `atAGlance` is two to five `{ label, value }` pairs copied from figures already in the story. Do not invent a number or a status.

## `video`

Optional. A YouTube clip shown after the lead photo, or after the first paragraph when the story has no photo. `youtube` is the 11-character id. Set `vertical: true` for a Short so the player stays 9:16 and about 360 pixels wide instead of a wide empty box. `title` is the player name. `heading` and `caption` are the lines around it. The embed uses youtube-nocookie.com and loads when the reader reaches it.

## Body

Write short paragraphs. A line that is only bold (`**First, the names**`) becomes a subhead. `**What's next**`, `**Timeline**`, and `**At a glance**` followed by a list render as a timeline. `**Sources**` followed by a list stays at the bottom in smaller type.

A blockquote is a pull quote:

```md
> The plant employs 1,590 people.
```

An in-body number or a side note still uses `StatBox` in an `.mdx` file. `variant="note"` is the side callout. The header cards replace the old single stat box at the top of the story, so don't repeat the same figure in both places. See the comment at the top of `src/components/StatBox.astro`.

Photos: [sources/image-guide.md](sources/image-guide.md).
