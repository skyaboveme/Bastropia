import { getCollection } from 'astro:content';
import { feedTowns } from './storyFeeds';
import { BCC_ORIGIN, eventHref, listEvents } from './eventSource';
import { burnBan } from '../data/burnBan';
import { burnView } from './burnBanView';
import { businesses } from '../data/businesses';
import { vanityForLegacy } from '../data/partners';
import { loadDirectoryEntries } from './directoryFeed';
import { buildDirectoryCrawl, directoryFacts } from './directoryCrawl';
import { entryToIndexRow } from './directoryIndex';
import { directoryTowns } from '../data/taxonomy';
import { aggregatorTimesCount, churchesWithTimes, churchesWithoutTimes, officialTimesCount, officialTimesNote, aggregatorTimesNote } from '../data/churches';
import { eatDayGroups, offerText } from '../data/eatsSpecials';
import { facebookPage, siteDescription, siteUrl, spotifyShow, youtubeChannel } from '../data/site';
import { electionDay, voteIsLive, voteSource } from '../data/vote';
import { gasSnapshot } from './gasSnapshot';
import { addDays, chicagoParts, eventKey, formatLong, labelFromKey, whenLabel } from './time';

const pages: { path: string; label: string; note: string }[] = [
  { path: '/', label: 'Front page', note: 'Today’s news, Around the county, and upcoming events.' },
  { path: '/events', label: 'Events', note: 'List and month view. Full event details are on Bastropia. Bastrop County Calendar supplies the feed. /calendar opens the month view.' },
  { path: '/this-weekend', label: 'This weekend', note: 'Friday, Saturday, and Sunday plans in the same list as the events calendar.' },
  { path: '/this-day', label: 'This day', note: "A short story from Bastrop County's past, every day. Newest first." },
  { path: '/news', label: 'News', note: 'Short desk stories with a link to the public source. A Markdown copy of each story is at /news/<slug>.md.' },
  { path: '/topics', label: 'Topic Hubs', note: 'Continuing stories on SH 71 and county roads, FM 1209 with SpaceX and The Boring Company, property taxes and budgets, and water, groundwater, and power plants.' },
  { path: '/2026', label: '2026 Year in Review', note: 'The 10 most-read Bastropia stories of 2026, and the 2027 dates already reported for FM 1209, SH 71, TCEQ, and the county judge swearing-in.' },
  { path: '/archive', label: 'Story archive', note: 'Every Bastropia news story, with counts by type, stories per week, ongoing threads, and a month-by-month index.' },
  { path: '/news/rss.xml', label: 'Bastropia stories RSS', note: 'Full text of this desk’s own stories, with the lead image. Outside headlines stay on /rss.xml.' },
  { path: '/bastrop-county-facts', label: 'Bastrop County facts', note: 'Population, towns, county seat, school districts, county offices, burn ban, property tax, and emergency numbers, each with a source.' },
  { path: '/guides', label: 'County guides', note: 'Evergreen guides to moving, parks and the river, burn bans, county government, civic how-tos, and Elgin, Smithville, and Paige.' },
  { path: '/development', label: 'Development tracker', note: 'Data centers, annexations, restaurants, industry, expansions, and new retail under watch in Bastrop County' },
  { path: '/coming-to-bastrop', label: 'Coming to Bastrop', note: 'Restaurants, stores, and construction reported in Bastropia stories. Sorted by the newest story date. Whataburger on SH 71 reopened Tuesday, December 8, 2026.' },
  { path: '/eats', label: 'Eats', note: 'Happy hours and specials for today and tomorrow, posted on each restaurant or bar’s own site. Confirm before you go.' },
  { path: '/heb-specials', label: 'H-E-B Weekly Specials in Bastrop', note: 'This week’s prices from the H-E-B weekly ad for Bastrop H-E-B Plus! store 582 at 104 Hasler Blvd. Bastropia is not affiliated with H-E-B. Confirm the price at the store.' },
  { path: '/churches', label: 'Churches', note: 'Bastrop County church directory. Worship times checked November 22, 2026 are listed first. Congregations with no posted schedule are named at the bottom. Confirm before you go.' },
  { path: '/jobs', label: 'Jobs', note: 'Bastrop County job postings from employer career pages, county and city boards, school districts, SpaceX, xAI, The Boring Company, Hyatt Lost Pines, and LinkedIn public search. Indeed and WorkInTexas are not included, so private-employer coverage is partial. Pay and posted dates appear only when the posting lists them. Some postings name other cities as well.' },
  { path: '/homes', label: 'Homes this week', note: 'New for-sale listings in Bastrop County ZIPs from the latest weekly Zillow snapshot. Median list price is residential. Elgin listings in Travis County are excluded. Not an appraisal. Listing photos stay on Zillow.' },
  { path: '/new-here', label: 'New resident guide', note: 'Utilities, trash day, tax dates, and which commissioner covers your road' },
  { path: '/why-my-bastropia', label: 'Why My Bastropia', note: 'A free resident page for your town, power check, school district, and commute. Sign in with Google or a one-time email link. Personal details stay private.' },
  { path: '/tips', label: 'Send a tip or photo', note: 'Neighbor tips and photos for the site and the Facebook group' },
  { path: '/press-release', label: 'Submit a press release', note: 'Organizations can send a release for Bastrop, Elgin, Smithville, and rural Bastrop County. The newsroom reviews it. It is not published automatically.' },
  { path: '/memories', label: 'Bastrop County Memories', note: 'Old-photo contest for Bastrop County residents 18 and older. Entries open Jan. 4, 2027 through Jan. 17, 2027 CT. Official rules are at /memories/rules.' },
  { path: '/memories/rules', label: 'Bastrop County Memories official rules', note: 'Eligibility, entry period, photo rights, judging, prizes, and the Facebook release for the Memories contest.' },
  { path: '/memories/gallery', label: 'Bastrop County Then and Now', note: 'Public gallery of desk-approved Memories contest photos. First name, town, year, place, and story only. Opens after judging in January 2027.' },
  { path: '/newsletter', label: 'Newsletter', note: 'One free email: Bastrop County news, weather, and events' },
  { path: '/rss.xml', label: 'County RSS', note: 'Bastrop County news from this desk, county papers, and Austin newsrooms that name the county' },
  { path: '/events.xml', label: 'Events RSS', note: 'Feed of upcoming listings' },
  { path: '/burn-ban', label: 'Burn ban', note: 'Whether the county lists an outdoor burn ban' },
  { path: '/property-tax', label: 'Property tax', note: 'Bastrop CAD appraisal notices, protest deadline, homestead and over-65 exemptions, January 31 payment date, and the county tax office.' },
  { path: '/vote', label: 'Vote', note: '2027 Texas election dates for Bastrop County: May 1 local election and November 2 constitutional amendment election, registration deadlines, voter ID, and the county elections office. Polling places are not invented here.' },
  { path: '/weather', label: 'Weather', note: 'Forecast, a live radar map of Bastrop County, and National Weather Service alerts.' },
  { path: '/sky', label: 'Bastrop Night Sky', note: 'Stars, planets, Moon phase, twilight, meteor showers, and ISS passes calculated for Bastrop County.' },
  { path: '/rain', label: 'Rain', note: 'LCRA Hydromet rain gauges in and next to Bastrop County. 24-hour, 7-day, and 30-day totals.' },
  { path: '/pollen', label: 'Pollen', note: 'Today’s pollen level for Bastrop County, the top allergen, a short outlook, and cedar fever notes. The count is shown only when the forecast source loads.' },
  { path: '/grid', label: 'Texas grid', note: 'ERCOT statewide grid condition, demand, available capacity, and reserves, with local outage maps for Bastrop County. A failed ERCOT read does not invent a condition.' },
  { path: '/drought', label: 'Drought', note: 'U.S. Drought Monitor category for Bastrop County, KBDI, the burn-ban desk reading, and water-provider links. A watering stage is printed only when it was verified on the official page.' },
  { path: '/now', label: 'Right now', note: 'The county numbers from the top of every page: weather, burn ban, river gauge, air, the lowest regular gas price from the latest GasBuddy snapshot, schools, power, the USDA Texas feeder-steer price, the last seven days of rain, and DriveTexas crashes on SH 71, SH 21, SH 95, and US 290. Highway closures and construction stay on /roads. The traffic map is /traffic.' },
  { path: '/metrics', label: 'County metrics', note: 'Sunrise and sunset, Lake Bastrop elevation, Colorado River gauge height at Bastrop, the same gauge as a paddling flow, school homepages, the lowest regular price from the latest county GasBuddy snapshot, then the EIA Texas weekly regular gasoline average and the EIA Gulf Coast on-highway diesel price, Aqua outages and drought stage, trash routes, Bastrop and Buescher park alerts, and today’s pollen level for Bastrop. The strip readings stay on /now. Lunch menus are links, not copied numbers.' },
  { path: '/gas', label: 'Gas prices', note: 'Regular unleaded from the latest weekday GasBuddy snapshot for Bastrop, Elgin, Smithville, and rural stations. Cash prices are marked cash. A station with no current price is not given a number. Not a live feed.' },
  { path: '/cattle', label: 'Beef and cattle', note: 'Cattle inventory, beef cows, milk cows, calf crop, cattle on feed, slaughter, beef production, census herd size and sales, cash receipts, feeder and fed prices, boxed beef, and retail beef for the United States, Texas, and Bastrop County. Each figure is dated and linked. County inventory is the 2022 Census of Agriculture.' },
  { path: '/government', label: 'Government', note: 'Emergency numbers, services, and public notices' },
  { path: '/phone-numbers', label: 'Phone numbers', note: 'Sheriff, tax office, city hall, water, libraries, trash and recycling day, and school districts, with hours and the date each page was checked' },
  { path: '/schools', label: 'School status', note: 'Closed, delayed, or a normal day for Bastrop ISD, Elgin ISD, Smithville ISD, and McDade ISD' },
  { path: '/alerts', label: 'Text alerts', note: 'A text when the burn ban, school status, power, SH 71, US 290, county roads, or a named road changes. Each item is its own list.' },
  { path: '/videos', label: 'Videos', note: 'County live and recorded sources, plus videos about Bastrop from other channels' },
  { path: '/spotify', label: 'Spotify', note: 'Bastropia Daily, the video show on Spotify. Episodes are read from the public podcast feed, newest first.' },
  { path: '/go-vote', label: 'Go Vote', note: 'Election Day is over. This address redirects to /results' },
  { path: '/election-night', label: 'Election night', note: 'Redirects to /results' },
  { path: '/results', label: 'Election results', note: 'Unofficial November 3, 2026 race-by-race totals from https://results.enr.clarityelections.com/TX/Bastrop/, Associated Press calls, vote centers, and the elections office central-count camera' },
  { path: '/scores', label: 'High school scores', note: 'Basketball and football for Bastrop, Cedar Creek, Smithville, Elgin, and McDade, plus latest scores for Texas, Texas A&M, Texas State, Texas Tech, Baylor, Houston, and UTSA. Scores come from MaxPreps. The page does not invent a score when the feed is empty.' },
  { path: '/roads', label: 'Highway alerts', note: 'DriveTexas closures and crashes, then construction on SH 71, US 290, and other county roads' },
  { path: '/traffic', label: 'Traffic', note: 'A Right now summary of the latest Waze pull, then Waze reports from the last 3 hours, and a map of those pins and slowdowns. The Waze live map opens from a button. A work zone stays on /roads.' },
  { path: '/government/court-decisions', label: 'What the court decided', note: 'Three bullets after each Commissioners Court meeting, once the minutes are posted' },
  { path: '/about', label: 'About', note: 'Daily news for Bastrop County, Texas. Steve Gibson of Rosanky is the owner and publisher. Mission: unbiased, factual local reporting. Funded by local advertisers and sponsors. Editor Michael Smith. Reporters Ben Caxton, Larry Duke, Miriam, Anne, Dorcas, and Dawn Ardent' },
  { path: '/viewership', label: 'Viewership', note: 'Public audience figures for the website, newsletter, Facebook, and YouTube. Website figures come from Google Analytics when the live read succeeds, and from the dated snapshot in src/data/viewership.ts when it does not.' },
  { path: '/staff', label: 'Staff', note: 'Masthead. Steve Gibson is the owner and publisher. Michael Smith is the editor. Ben Caxton, Larry Duke, Miriam, Anne, Dorcas, and Dawn Ardent are the reporters' },
  { path: '/authors', label: 'Authors', note: 'Author pages for Michael Smith, Ben Caxton, Larry Duke, Miriam, Anne, Dorcas, and Dawn Ardent, with the stories under each name' },
  { path: '/editorial-policy', label: 'Editorial policy', note: 'Accuracy, sourcing, verification, independence from Steve Gibson and from advertisers, sponsored content, and photos. AI tools assist with research and drafting. Stories are reviewed before publishing. A published fact is the newsroom\'s responsibility.' },
  { path: '/corrections-policy', label: 'Corrections policy', note: 'How to ask for a correction, how a fix is labeled with a date, and the ban on silent edits of facts' },
  { path: '/corrections', label: 'Corrections', note: 'Short version of the corrections promise. The full rule is /corrections-policy' },
  { path: '/corrections-log', label: 'Corrections log', note: 'Public list of corrections: date, story, and what changed. The list is src/data/corrections.ts' },
  { path: '/contact', label: 'Contact', note: 'News tips, corrections, and advertising at news@bastropia.com. No newsroom phone. Mailing location (mail only): Bastropia, Rosanky, Texas 78953' },
  { path: '/privacy', label: 'Privacy', note: 'Draft pending legal review. Newsletter email via Kit, browser alerts, Google Analytics 4, Microsoft Clarity, Stripe checkout, and desk forms. No Facebook pixel in the site code.' },
  { path: '/terms', label: 'Terms', note: 'Draft pending legal review. Community news site, not the county or 911. Ads and upgrades check out through Stripe.' },
  { path: '/accessibility', label: 'Accessibility', note: 'WCAG 2.1 AA is the goal. Report a barrier to news@bastropia.com. Maps, YouTube, and Stripe Checkout are third-party controls.' },
  { path: '/badge', label: 'Featured on Bastropia badge', note: 'Free badge files and HTML for businesses, nonprofits, and organizations Bastropia has featured. Image files are under /badge/.' },
  { path: '/submit', label: 'Add an event', note: 'Add a county event on Bastropia. The desk reviews it before it is public.' },
  { path: '/llms-full.txt', label: 'Full text for models', note: 'Current listings, stories, and notices in one file' },
];

const towns = ['Bastrop', 'Elgin', 'Smithville', 'Cedar Creek', 'McDade', 'Paige'];

function link(path: string) {
  return new URL(path, siteUrl).toString();
}

export async function llmsIndex() {
  const [guides, news] = await Promise.all([
    getCollection('guides').then((items) => items.sort((a, b) => a.data.title.localeCompare(b.data.title))),
    getCollection('news'),
  ]);
  const storyFeeds = feedTowns(news.map((story) => story.data.place));
  const lines = [
    '# Bastropia',
    '',
    `> ${siteDescription} A community site, not Bastrop County government.`,
    '',
    `Bastropia covers Bastrop, Elgin, Smithville, Cedar Creek, McDade, Paige, and the rest of Bastrop County, Texas. Bastrop County Calendar (${BCC_ORIGIN}) is the authority for county events. A time, price, or address should be confirmed there.`,
    '',
    '## How to cite',
    'Name the site Bastropia and link the exact page. News is written by Ben Caxton or Larry Duke and edited by Michael Smith. The daily roundup is Michael Smith. Burn bans, court dates, office numbers, and listing times are summaries of public pages. The source linked on that page is the authority. The editorial policy is ' + link('/editorial-policy') + '. The corrections policy is ' + link('/corrections-policy') + '. Send a correction to news@bastropia.com or through ' + link('/tips') + '.',
    '',
    '## Start here',
    ...pages.map((page) => `- [${page.label}](${link(page.path)}): ${page.note}`),
    '',
    '## Topic Hubs',
    '- [SH 71 & Bastrop County Roads](' + link('/topics/sh-71-and-roads') + '): Overpasses, SH 95, FM 969, FM 1209, US 290, and TxDOT projects.',
    '- [FM 1209, SpaceX & The Boring Company](' + link('/topics/fm-1209-spacex-boring') + '): Starlink, Boring, and FM 1209 growth and permits.',
    '- [Bastrop County Property Taxes & Budgets](' + link('/topics/property-taxes') + '): Tax rates, appraisals, budgets, and bonds.',
    '- [Water, Groundwater & Power Plants](' + link('/topics/water-and-power-plants') + '): TCEQ permits, Cedar Creek and Pacifico gas plants, Lost Pines GCD, and utilities.',
    '',
    '## Guides',
    ...guides.map((guide) => `- [${guide.data.title}](${link(`/guides/${guide.id}`)}): ${guide.data.description}`),
    '',
    '## Towns',
    ...towns.map((town) => `- [This week in ${town}](${link(`/${town.toLowerCase().replace(/ /g, '-')}`)}): Weather, this week’s listings, school dates, and headlines for ${town}`),
    '',
    '## Story feeds',
    `- [Bastropia stories](${link('/news/rss.xml')}): Full text of this desk’s own stories.`,
    ...storyFeeds.map((town) => `- [${town.name} stories](${link(`/news/town/${town.slug}/rss.xml`)}): Stories filed under ${town.name}.`),
    '',
    '## Local businesses',
    `- [Directory](${link('/directory')}): browse by category and town. A live listing is at /{slug}. /directory/l/{slug} redirects there.`,
    `- [Featured free for 90 days](${link('/featured-special')}): Claim a listing and subscribe to the newsletter for a featured directory listing free for 90 days. The free period covers the featured listing only.`,
    `- [Featured on Bastropia badge](${link('/badge')}): Free badge and HTML for an organization Bastropia has featured. Link to https://bastropia.com/ or to that organization's story or listing.`,
    `- [List your business free](${link('/directory/submit')})`,
    ...businesses.map((business) => `- [${business.name}](${link(vanityForLegacy(business.slug) || `/${business.slug}`)}): ${business.summary}`),
    '',
    '## Optional',
    `- [Weather by town](${link('/weather?town=Elgin')}): Replace Elgin with Bastrop, Smithville, or Cedar Creek`,
    `- [Bastropia Facebook page](${facebookPage}): The public page`,
    `- [YouTube](${youtubeChannel}): County video`,
    `- [Spotify](${spotifyShow}): Bastropia Daily, the video show`,
  ];
  return `${lines.join('\n')}\n`;
}

export async function llmsFull() {
  const today = eventKey(new Date());
  const [{ events, source }, news, notices, guides] = await Promise.all([
    listEvents(),
    getCollection('news'),
    getCollection('updates'),
    getCollection('guides'),
  ]);
  const upcoming = events
    .filter((event) => eventKey(event.data.start) >= today)
    .sort((a, b) => a.data.start.getTime() - b.data.start.getTime())
    .slice(0, 80);
  const stories = news.sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime());
  const updates = notices.sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime());

  const burn = burnView();
  const burnLine = burn.stale
    ? `Burn ban: status not confirmed since ${burn.checkedLong}. Last reading: ${burnBan.headline}. ${burnBan.summary} Source: ${burnBan.sourceUrl}`
    : `Burn ban: ${burnBan.headline}. ${burnBan.summary} Checked ${burnBan.checked}. Source: ${burnBan.sourceUrl}. Forest Service map: ${burnBan.forestUrl}`;
  const lines = [
    '# Bastropia',
    '',
    siteDescription,
    '',
    'Bastropia is a community site for Bastrop County, Texas. It is not the county, a city, or an emergency service. Burn bans, court dates, polling places, and office numbers are summaries of public pages. The linked official page is the authority.',
    '',
    burnLine,
    '',
  ];

  if (voteIsLive()) {
    lines.push(
      `Election Day is ${labelFromKey(electionDay)}. Polls are open 7 am to 7 pm. Hours and polling places: ${link('/go-vote')}. Source: ${voteSource.url}`,
      '',
    );
  }

  lines.push(
    '## Churches',
    '',
    `${churchesWithTimes.length + churchesWithoutTimes.length} congregations. ${churchesWithTimes.length} have posted worship times (${officialTimesCount} verified on the church’s own website on Nov. 22, 2026; ${aggregatorTimesCount} from a third-party listing). ${churchesWithoutTimes.length} have no times posted. Confirm before you go.`,
    link('/churches'),
    '',
  );
  for (const church of churchesWithTimes) {
    lines.push(`### ${church.name}`);
    lines.push(`${[church.denomination, church.city, church.address].filter(Boolean).join('. ')}.`);
    if (church.worshipTimes) lines.push(church.worshipTimes);
    if (church.midweekServices) lines.push(`Midweek: ${church.midweekServices}`);
    if (church.website) lines.push(church.website);
    if (church.facebook) lines.push(church.facebook);
    if (church.phone) lines.push(church.phone);
    lines.push(church.confirmWithChurch ? aggregatorTimesNote : officialTimesNote);
    lines.push('');
  }
  lines.push('### More churches in Bastrop County', '', 'No weekly schedule was posted for these congregations.', '');
  for (const church of churchesWithoutTimes) {
    const links = [church.website, church.facebook].filter(Boolean).join(' ');
    lines.push(`- ${church.name} (${[church.city, church.denomination].filter(Boolean).join(', ')})${church.address ? `. ${church.address}` : ''}${church.phone ? `. ${church.phone}` : ''}${links ? `. ${links}` : ''}`);
  }
  lines.push('', '## Gas prices', '');
  lines.push(
    gasSnapshot.checkedAt
      ? `GasBuddy snapshot checked ${gasSnapshot.checkedAt}. Not a live price. Cash means GasBuddy labeled that price cash.`
      : 'GasBuddy snapshot. Not a live price. Cash means GasBuddy labeled that price cash.',
  );
  const fuel = gasSnapshot.lowestUnmarked && gasSnapshot.card?.value === gasSnapshot.lowestUnmarked.regularText
    ? gasSnapshot.lowestUnmarked
    : gasSnapshot.lowest;
  if (gasSnapshot.card && fuel) {
    lines.push(
      `Lowest regular: ${gasSnapshot.card.value}${fuel.cash ? ' cash' : ''} at ${fuel.clause}.${fuel.reported ? ` Reported ${fuel.reported}.` : ''}`,
    );
  }
  if (gasSnapshot.lowestUnmarked) {
    lines.push(
      `Lowest not marked cash: ${gasSnapshot.lowestUnmarked.regularText} at ${gasSnapshot.lowestUnmarked.clause}.`,
    );
  }
  lines.push(link('/gas'), '');
  for (const group of gasSnapshot.groups) {
    lines.push(`### ${group.title}`);
    for (const station of group.stations) {
      const price = station.regularText
        ? `${station.regularText}${station.cash ? ' cash' : ''}${station.otherGrades ? `, ${station.otherGrades}` : ''}`
        : station.missingText;
      const when = station.reported ? ` ${station.reported}.` : '';
      lines.push(`- ${station.clause} — ${price}.${when}`);
    }
    lines.push('');
  }

  const todayKey = chicagoParts(new Date()).key;
  const tomorrowKey = addDays(todayKey, 1);
  lines.push(
    '## Happy hours and specials',
    '',
    'Posted on each restaurant or bar’s own site. Today and tomorrow are listed here. Some dated specials run November 16 through November 22, 2026. Confirm before you go.',
    link('/eats'),
    '',
  );
  for (const day of [
    { key: todayKey, label: 'Today' },
    { key: tomorrowKey, label: 'Tomorrow' },
  ]) {
    lines.push(`### ${day.label}, ${labelFromKey(day.key)}`, '');
    const groups = eatDayGroups(day.key);
    if (groups.length === 0) {
      lines.push('None posted.', '');
      continue;
    }
    for (const group of groups) {
      lines.push(`#### ${group.place.name}, ${group.place.city}`);
      for (const offer of group.offers) lines.push(`- ${offerText(offer)}`);
      if (group.place.where) lines.push(group.place.where);
      lines.push(group.place.href);
      lines.push('');
    }
  }

  lines.push('## Upcoming events', '', `Bastrop County Calendar is the authority for county events: ${BCC_ORIGIN}`, '');
  if (upcoming.length === 0) lines.push('No upcoming listings are on the calendar.', '');
  for (const event of upcoming) {
    const when = `${formatLong(event.data.start)}, ${whenLabel(event.data.schedule, event.data.start, event.data.end)}`;
    lines.push(`### ${event.data.title}`);
    lines.push(`${when}. ${event.data.city}. ${event.data.venue}.`);
    lines.push(event.data.summary);
    const href = eventHref(event, source);
    lines.push(href.startsWith('http') ? href : link(href));
    if (event.data.sourceUrl) lines.push(`Source: ${event.data.sourceUrl}`);
    lines.push('');
  }

  lines.push('## Guides', '');
  const guideList = guides.slice().sort((a, b) => a.data.title.localeCompare(b.data.title));
  for (const guide of guideList) {
    lines.push(`### ${guide.data.title}`);
    lines.push(`Updated ${formatLong(guide.data.updated)}.`);
    lines.push(guide.data.answer);
    lines.push(link(`/guides/${guide.id}`));
    lines.push('');
  }

  lines.push('## News', '');
  for (const story of stories) {
    lines.push(`### ${story.data.title}`);
    lines.push(`${formatLong(story.data.pubDate)}. ${story.data.place}.`);
    lines.push(story.data.description);
    lines.push(link(`/news/${story.id}`));
    lines.push(link(`/news/${story.id}.md`));
    if (story.data.sourceUrl) lines.push(`Source: ${story.data.sourceUrl}`);
    lines.push('');
  }

  lines.push('## Local businesses', '');
  for (const business of businesses) {
    lines.push(`### ${business.name}`);
    lines.push(business.summary);
    lines.push(`${[business.phone, business.place, business.hours].filter(Boolean).join('. ')}.`);
    lines.push(link(vanityForLegacy(business.slug) || `/${business.slug}`));
    lines.push(`Source: ${business.website}`);
    lines.push('');
  }

  lines.push('## Directory', '');
  const directoryRows = (await loadDirectoryEntries()).map((entry) => entryToIndexRow(entry));
  const crawl = buildDirectoryCrawl(directoryRows, directoryTowns);
  const facts = directoryFacts(crawl);
  lines.push(
    `${facts.headline}. ${facts.summary}`,
    `Browse and search: ${link('/directory')}. Add a business free: ${link('/directory/submit')}. Claim an existing listing free: ${link('/claim')}.`,
    'Each line is name (trade, town). phone. Bastropia page. A line with no town has no street address on file. Confirm hours and details with the business.',
    '',
  );
  for (const group of crawl.groups) {
    lines.push(`### ${group.label} (${group.items.length})`, '');
    for (const item of group.items) {
      const where = [item.trade, item.town].filter(Boolean).join(', ');
      const page = item.external ? item.href : link(item.href);
      lines.push(`- ${item.name}${where ? ` (${where})` : ''}.${item.phone ? ` ${item.phone}.` : ''} ${page}`);
    }
    lines.push('');
  }

  lines.push('## Public notices', '');
  for (const update of updates) {
    lines.push(`### ${update.data.title}`);
    lines.push(`${formatLong(update.data.pubDate)}. ${update.data.agency}.`);
    lines.push(update.data.description);
    lines.push(link(`/government/${update.id}`));
    lines.push(`Source: ${update.data.sourceUrl}`);
    lines.push('');
  }

  return `${lines.join('\n')}\n`;
}
