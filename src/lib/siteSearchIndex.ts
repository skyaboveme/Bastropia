import { pageHubs } from './crawlSitemap.ts';
import { clipSearchSnippet, type SiteSearchItem, type SiteSearchKind } from './siteSearch.ts';

export type SearchNews = {
  id: string;
  data: { title: string; description: string; place: string; pubDate: Date; tags?: string[] };
};

export type SearchEvent = {
  id: string;
  data: { title: string; summary: string; venue: string; city: string; category: string; start: Date };
};

export type SearchGuide = {
  id: string;
  data: { title: string; description: string; towns: string[] };
};

export type SearchUpdate = {
  id: string;
  data: { title: string; description: string; agency: string; pubDate: Date };
};

export type SearchDecision = {
  id: string;
  data: { title: string; description: string; meetingDate: string };
};

export type SearchSocial = {
  id: string;
  data: { title: string; summary: string; group: string; city?: string; pubDate: Date };
};

export type SearchDirectory = {
  name: string;
  category: string;
  town: string | null;
  href: string;
  summary: string;
};

export type SearchService = {
  name: string;
  detail: string;
  phone?: string;
  group: string;
};

const PAGE_COPY: Record<string, { title: string; snippet: string }> = {
  '/': { title: 'Front page', snippet: 'Today’s story, weather, and what is on in Bastrop County.' },
  '/events': { title: 'Events', snippet: 'The calendar of what is happening in Bastrop County.' },
  '/news': { title: 'News', snippet: 'Short briefings from the county desk.' },
  '/topics': { title: 'Topic Hubs', snippet: 'Continuing stories on roads, FM 1209, taxes, and water and power.' },
  '/topics/sh-71-and-roads': { title: 'SH 71 & Bastrop County Roads', snippet: 'Overpasses, SH 95, FM 969, FM 1209, US 290, and TxDOT projects.' },
  '/topics/fm-1209-spacex-boring': { title: 'FM 1209, SpaceX & The Boring Company', snippet: 'Starlink, Boring, and FM 1209 growth and permits.' },
  '/topics/property-taxes': { title: 'Bastrop County Property Taxes & Budgets', snippet: 'Tax rates, appraisals, budgets, and bonds.' },
  '/topics/water-and-power-plants': { title: 'Water, Groundwater & Power Plants', snippet: 'TCEQ permits, Cedar Creek and Pacifico gas plants, Lost Pines GCD, and utilities.' },
  '/2026': { title: '2026 Year in Review', snippet: 'Most-read Bastropia stories of 2026 and what to watch in 2027.' },
  '/archive': { title: 'Archive', snippet: 'Past Bastropia stories.' },
  '/guides': { title: 'Guides', snippet: 'Practical answers for living in Bastrop County.' },
  '/development': { title: 'Development', snippet: 'Building, roads, and growth around the county.' },
  '/coming-to-bastrop': { title: 'Coming to Bastrop', snippet: 'Restaurants, stores, and construction on the way.' },
  '/this-weekend': { title: 'WeekEnd', snippet: 'Friday through Sunday in the county.' },
  '/this-day': { title: 'This day', snippet: 'This day in Bastrop County history.' },
  '/scores': { title: 'Scores', snippet: 'Basketball and football for county high schools.' },
  '/results': { title: 'Results', snippet: 'Game results for county high schools.' },
  '/videos': { title: 'Videos', snippet: 'Newest videos from local channels.' },
  '/tv': { title: 'TV', snippet: 'Bastropia TV schedule.' },
  '/spotify': { title: 'Spotify', snippet: 'The Bastropia show on Spotify.' },
  '/weather': { title: 'Weather', snippet: 'Bastrop County forecast and alerts.' },
  '/sky': { title: 'Sky', snippet: 'Stars, planets, and the Moon over Bastrop County.' },
  '/rain': { title: 'Rain', snippet: 'LCRA rain gauges across the county.' },
  '/pollen': { title: 'Pollen', snippet: 'Today’s pollen level and top allergen for Bastrop County.' },
  '/grid': { title: 'Texas grid', snippet: 'ERCOT grid condition, demand, capacity, and reserves.' },
  '/drought': { title: 'Drought', snippet: 'Drought category, KBDI, burn ban, and water restrictions.' },
  '/now': { title: 'Right now', snippet: 'Burn ban, weather, and what is happening now.' },
  '/metrics': { title: 'Metrics', snippet: 'County numbers, fuel, and local measures.' },
  '/cattle': { title: 'Cattle', snippet: 'Beef counts and prices, here and beyond.' },
  '/gas': { title: 'Gas prices', snippet: 'Regular prices at county stations.' },
  '/lottery': { title: 'Lottery', snippet: 'Texas Lottery numbers and jackpots.' },
  '/movies': { title: 'Movies', snippet: 'Movies playing near Bastrop County.' },
  '/heb-specials': { title: 'H-E-B specials', snippet: 'This week’s ad at the Bastrop store.' },
  '/government': { title: 'Government', snippet: 'Offices, numbers, and public notices.' },
  '/government/court-decisions': { title: 'Court decisions', snippet: 'Commissioners court notes and decisions.' },
  '/new-here': { title: 'New here', snippet: 'A start for people new to Bastrop County.' },
  '/why-my-bastropia': { title: 'Why My Bastropia', snippet: 'How the town picker works.' },
  '/bastrop-county-facts': { title: 'Bastrop County facts', snippet: 'County facts, towns, and figures.' },
  '/schools': { title: 'Schools', snippet: 'School districts and campuses in the county.' },
  '/alerts': { title: 'Alerts', snippet: 'Get Bastropia alerts.' },
  '/roads': { title: 'Roads', snippet: 'Closures and work zones on SH 71 and US 290.' },
  '/traffic': { title: 'Traffic', snippet: 'DriveTexas map and highway crashes.' },
  '/phone-numbers': { title: 'Phone numbers', snippet: 'County offices, emergency numbers, and services.' },
  '/burn-ban': { title: 'Burn ban', snippet: 'Outdoor burning status for Bastrop County.' },
  '/property-tax': { title: 'Property tax', snippet: 'Appraisal, protest, exemption, and payment dates.' },
  '/vote': { title: 'Vote', snippet: '2027 election dates, registration, and voter ID.' },
  '/about': { title: 'About', snippet: 'What Bastropia is and who runs the desk.' },
  '/behind-the-scenes': { title: 'Behind the scenes', snippet: 'How the Bastropia desk works.' },
  '/viewership': { title: 'Viewership', snippet: 'How people use Bastropia.' },
  '/staff': { title: 'Staff', snippet: 'The people behind Bastropia.' },
  '/authors': { title: 'Authors', snippet: 'Bastropia reporters and bylines.' },
  '/editorial-policy': { title: 'Editorial policy', snippet: 'How Bastropia reports and corrects stories.' },
  '/corrections-policy': { title: 'Corrections policy', snippet: 'How to ask for a correction.' },
  '/corrections': { title: 'Corrections', snippet: 'Correction requests and published fixes.' },
  '/corrections-log': { title: 'Corrections log', snippet: 'A log of published corrections.' },
  '/contact': { title: 'Contact', snippet: 'Reach the Bastropia newsroom.' },
  '/privacy': { title: 'Privacy', snippet: 'How Bastropia handles personal information.' },
  '/terms': { title: 'Terms', snippet: 'Terms for using Bastropia.' },
  '/accessibility': { title: 'Accessibility', snippet: 'Accessibility on Bastropia.' },
  '/advertise': { title: 'Advertise', snippet: 'Reach Bastrop County readers.' },
  '/badge': { title: 'Featured on Bastropia badge', snippet: 'Badge HTML for organizations Bastropia has featured.' },
  '/newsletter': { title: 'Newsletter', snippet: 'The Bastropia email.' },
  '/directory': { title: 'Directory', snippet: 'Businesses by town and trade.' },
  '/claim': { title: 'Claim a listing', snippet: 'Claim a directory listing.' },
  '/eats': { title: 'Eats', snippet: 'Restaurants and daily specials.' },
  '/churches': { title: 'Churches', snippet: 'Worship times, grouped by town.' },
  '/jobs': { title: 'Jobs', snippet: 'Hiring now in Bastrop County.' },
  '/homes': { title: 'Homes', snippet: 'New for-sale listings this week.' },
  '/directory/submit': { title: 'List a business', snippet: 'Submit a directory listing.' },
  '/submit': { title: 'Add an event', snippet: 'Send an event to the calendar.' },
  '/tips': { title: 'Tips', snippet: 'Send a news tip to the desk.' },
  '/press-release': { title: 'Press release', snippet: 'Submit a press release.' },
  '/search': { title: 'Search', snippet: 'Search events, news, notices, and services.' },
};

function titleFromPath(path: string) {
  const slug = path.replace(/^\//, '').replace(/\//g, ' ');
  return slug
    .split(/[-\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function item(
  kind: SiteSearchKind,
  title: string,
  href: string,
  snippet: string,
  meta: string,
  extra = '',
): SiteSearchItem {
  const cleanSnippet = clipSearchSnippet(snippet, 120);
  return {
    title,
    kind,
    href,
    snippet: cleanSnippet,
    meta,
    haystack: `${title} ${kind} ${cleanSnippet} ${meta} ${extra}`.trim(),
  };
}

export function pageSearchItems(): SiteSearchItem[] {
  const seen = new Set<string>();
  const pages = [...pageHubs.map((entry) => entry.path), '/search'];
  const rows: SiteSearchItem[] = [];
  for (const path of pages) {
    if (seen.has(path) || path === '/') continue;
    seen.add(path);
    const copy = PAGE_COPY[path] ?? { title: titleFromPath(path), snippet: `${titleFromPath(path)} on Bastropia.` };
    rows.push(item('Page', copy.title, path, copy.snippet, 'Page', path.replace(/\//g, ' ')));
  }
  return rows;
}

export function buildSiteSearchIndex(input: {
  news?: SearchNews[];
  events?: SearchEvent[];
  guides?: SearchGuide[];
  updates?: SearchUpdate[];
  decisions?: SearchDecision[];
  social?: SearchSocial[];
  directory?: SearchDirectory[];
  services?: SearchService[];
  formatDate?: (date: Date) => string;
}): SiteSearchItem[] {
  const formatDate = input.formatDate ?? ((date: Date) => date.toISOString().slice(0, 10));
  const rows: SiteSearchItem[] = [...pageSearchItems()];

  for (const story of input.news ?? []) {
    rows.push(
      item(
        'News',
        story.data.title,
        `/news/${story.id}`,
        story.data.description,
        `${story.data.place} · ${formatDate(story.data.pubDate)}`,
        `${story.data.place} ${(story.data.tags ?? []).join(' ')}`,
      ),
    );
  }

  for (const event of input.events ?? []) {
    rows.push(
      item(
        'Event',
        event.data.title,
        `/events/${event.id}`,
        event.data.summary,
        `${event.data.city} · ${formatDate(event.data.start)}`,
        `${event.data.venue} ${event.data.city} ${event.data.category}`,
      ),
    );
  }

  for (const guide of input.guides ?? []) {
    rows.push(
      item('Guide', guide.data.title, `/guides/${guide.id}`, guide.data.description, guide.data.towns.join(', '), guide.data.towns.join(' ')),
    );
  }

  for (const update of input.updates ?? []) {
    rows.push(
      item(
        'Notice',
        update.data.title,
        `/government/${update.id}`,
        update.data.description,
        `${update.data.agency} · ${formatDate(update.data.pubDate)}`,
        update.data.agency,
      ),
    );
  }

  for (const meeting of input.decisions ?? []) {
    rows.push(
      item('Court', meeting.data.title, '/government/court-decisions', meeting.data.description, meeting.data.meetingDate, meeting.id),
    );
  }

  for (const post of input.social ?? []) {
    rows.push(
      item(
        'Social',
        post.data.title,
        `/social/${post.id}`,
        post.data.summary,
        [post.data.city, post.data.group, formatDate(post.data.pubDate)].filter(Boolean).join(' · '),
        `${post.data.group} ${post.data.city ?? ''}`,
      ),
    );
  }

  for (const business of input.directory ?? []) {
    if (!business.href || !business.name) continue;
    rows.push(
      item(
        'Directory',
        business.name,
        business.href,
        business.summary || `${business.category} in ${business.town || 'Bastrop County'}.`,
        [business.town || 'Bastrop County', business.category].filter(Boolean).join(' · '),
        `${business.category} ${business.town ?? ''} ${business.summary}`,
      ),
    );
  }

  for (const service of input.services ?? []) {
    rows.push(
      item(
        'Service',
        service.name,
        '/phone-numbers',
        service.detail,
        [service.group, service.phone].filter(Boolean).join(' · '),
        `${service.group} ${service.phone ?? ''}`,
      ),
    );
  }

  return rows;
}
