import type { CollectionEntry } from 'astro:content';
import { aiTag, authorBySlug, authorPortrait, editorSlug, storyAuthor } from '../data/authors.ts';
import { facebookPage, newsroomEmail, siteDescription, siteName, siteUrl, spotifyShow, youtubeChannel } from '../data/site.ts';
import { dailyFeatureDek } from './dailyEdition.ts';
import { isVideoId, videoEmbed } from './dailyVideoFeed.ts';
import { phoneLinks, type Church } from '../data/churches.ts';
import { mapsSearchUrl } from './maps.ts';
import { eventKey, TZ } from './time.ts';

export const orgId = `${siteUrl}/#organization`;
export const siteId = `${siteUrl}/#website`;

export function townPlace(town: { name: string; slug: string }) {
  return {
    '@type': 'Place',
    name: `${town.name}, Texas`,
    url: absolute(`/${town.slug}`),
    address: {
      '@type': 'PostalAddress',
      addressLocality: town.name,
      addressRegion: 'TX',
      addressCountry: 'US',
    },
    containedInPlace: { '@type': 'AdministrativeArea', name: 'Bastrop County, Texas' },
  };
}

export function absolute(path: string) {
  return new URL(path, siteUrl).toString();
}

export function stringify(data: unknown) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function graph(nodes: Record<string, unknown>[]) {
  return { '@context': 'https://schema.org', '@graph': nodes };
}

export function publisherLogo() {
  return {
    '@type': 'ImageObject',
    url: absolute('/brand/logo.png'),
    width: 1024,
    height: 1024,
  };
}

/** Policy URLs Google News reads on the publisher. */
export function publisherPolicies() {
  return {
    publishingPrinciples: absolute('/editorial-policy'),
    ethicsPolicy: absolute('/editorial-policy'),
    correctionsPolicy: absolute('/corrections-policy'),
    ownershipFundingInfo: absolute('/about'),
  };
}

export function organization() {
  return {
    '@type': 'NewsMediaOrganization',
    '@id': orgId,
    name: siteName,
    url: `${siteUrl}/`,
    description: siteDescription,
    ...publisherPolicies(),
    actionableFeedbackPolicy: absolute('/contact'),
    masthead: absolute('/staff'),
    email: newsroomEmail,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Rosanky',
      addressRegion: 'TX',
      postalCode: '78953',
      addressCountry: 'US',
    },
    founder: {
      '@type': 'Person',
      name: 'Steve Gibson',
    },
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'newsroom',
      email: newsroomEmail,
      url: absolute('/contact'),
    },
    logo: publisherLogo(),
    areaServed: {
      '@type': 'AdministrativeArea',
      name: 'Bastrop County, Texas',
    },
    sameAs: [facebookPage, youtubeChannel, spotifyShow],
    knowsAbout: [
      'Bastrop County events',
      'Bastrop Texas',
      'Elgin Texas',
      'Smithville Texas',
      'Cedar Creek Texas',
      'burn bans',
      'local government meetings',
    ],
  };
}

export function website() {
  return {
    '@type': 'WebSite',
    '@id': siteId,
    name: siteName,
    url: `${siteUrl}/`,
    description: siteDescription,
    inLanguage: 'en-US',
    publisher: { '@id': orgId },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${siteUrl}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function webPage(options: {
  path: string;
  name: string;
  description: string;
  type?: string;
  image?: string;
  dateModified?: string;
}) {
  return {
    '@type': options.type ?? 'WebPage',
    '@id': `${absolute(options.path)}#webpage`,
    url: absolute(options.path),
    name: options.name,
    description: options.description,
    isPartOf: { '@id': siteId },
    publisher: { '@id': orgId },
    inLanguage: 'en-US',
    ...(options.dateModified ? { dateModified: options.dateModified } : {}),
    ...(options.image ? { primaryImageOfPage: absolute(options.image) } : {}),
  };
}

export function breadcrumb(items: { name: string; path: string }[]) {
  const chain = [{ name: siteName, path: '/' }, ...items];
  return {
    '@type': 'BreadcrumbList',
    itemListElement: chain.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absolute(item.path),
    })),
  };
}

export function linkList(name: string, items: { name: string; path: string }[]) {
  return {
    '@type': 'ItemList',
    name,
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      url: absolute(item.path),
    })),
  };
}

function offsetFor(date: Date) {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' })
    .formatToParts(date)
    .find((part) => part.type === 'timeZoneName')?.value ?? 'GMT-06:00';
  const match = name.match(/([+-])(\d{1,2})(?::?(\d{2}))?/);
  if (!match) return '-06:00';
  return `${match[1]}${match[2].padStart(2, '0')}:${(match[3] ?? '00').padStart(2, '0')}`;
}

/** Local civil time, so an all-day listing stays on the county's calendar day. */
export function schemaDate(date: Date, allDay = false) {
  if (allDay) return eventKey(date);
  const bag: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)) {
    bag[part.type] = part.value;
  }
  const hour = bag.hour === '24' ? '00' : bag.hour;
  return `${bag.year}-${bag.month}-${bag.day}T${hour}:${bag.minute}:${bag.second}${offsetFor(date)}`;
}

const eventStatusUrl: Record<string, string> = {
  scheduled: 'https://schema.org/EventScheduled',
  cancelled: 'https://schema.org/EventCancelled',
  postponed: 'https://schema.org/EventPostponed',
  rescheduled: 'https://schema.org/EventRescheduled',
  'moved-online': 'https://schema.org/EventMovedOnline',
};

const attendanceUrl: Record<string, string> = {
  offline: 'https://schema.org/OfflineEventAttendanceMode',
  online: 'https://schema.org/OnlineEventAttendanceMode',
  mixed: 'https://schema.org/MixedEventAttendanceMode',
};

/** A cost line that says the event is free. Other wording stays off the schema. */
export function costIsFree(cost: string) {
  const text = cost.trim();
  return /^free\b/i.test(text) || /^public meeting\b/i.test(text) || /^0+(?:\.0+)?$/.test(text);
}

function openOffer(url: string, description?: string) {
  return {
    '@type': 'Offer' as const,
    url,
    availability: 'https://schema.org/InStock',
    priceCurrency: 'USD',
    ...(description ? { description } : {}),
  };
}

/** Price from the cost line. Vague costs omit the offer instead of inventing a ticket price. */
export function eventOffers(cost: string, url: string, validFrom?: string) {
  const text = cost.trim();
  const stamp = validFrom ? { validFrom } : {};
  if (costIsFree(text)) {
    return {
      ...openOffer(url, text || 'Free'),
      price: '0',
      ...stamp,
    };
  }
  const amounts = [...text.matchAll(/\$(\d+(?:\.\d{1,2})?)/g)].map((match) => match[1]);
  if (!amounts.length && /^\d+(?:\.\d{1,2})?$/.test(text)) amounts.push(text);
  if (!amounts.length) return undefined;
  if (amounts.length === 1) {
    return {
      '@type': 'Offer',
      price: amounts[0],
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url,
      description: text,
      ...stamp,
    };
  }
  const numbers = amounts.map(Number);
  return {
    '@type': 'AggregateOffer',
    lowPrice: String(Math.min(...numbers)),
    highPrice: String(Math.max(...numbers)),
    priceCurrency: 'USD',
    offerCount: amounts.length,
    url,
    description: text,
    ...stamp,
  };
}

function offerValidFrom(event: CollectionEntry<'events'>) {
  const data = event.data as { published?: Date; updated?: Date };
  const when = data.published ?? data.updated;
  if (!when || Number.isNaN(when.getTime())) return undefined;
  return schemaDate(when, false);
}

const DEFAULT_TIMED_HOURS = 2;

/** End time for schema. Known ends stay as listed. Missing ends use the same day, or two hours after a timed start. */
export function eventEndDate(event: { data: { start: Date; end?: Date; schedule: string } }) {
  const allDay = event.data.schedule === 'all-day';
  if (event.data.end) return schemaDate(event.data.end, allDay);
  if (allDay) return schemaDate(event.data.start, true);
  return schemaDate(new Date(event.data.start.getTime() + DEFAULT_TIMED_HOURS * 60 * 60 * 1000), false);
}

function performerNames(value: string | string[] | undefined) {
  if (!value) return [];
  return (Array.isArray(value) ? value : [value]).map((name) => name.trim()).filter(Boolean);
}

export function eventNode(event: CollectionEntry<'events'>, canonical?: string) {
  const page = canonical ? (canonical.startsWith('http') ? canonical : absolute(canonical)) : absolute(`/events/${event.id}`);
  const city = event.data.city === 'Countywide' ? 'Bastrop County' : event.data.city;
  const allDay = event.data.schedule === 'all-day';
  const address: Record<string, string> = {
    '@type': 'PostalAddress',
    addressLocality: city,
    addressRegion: 'TX',
    addressCountry: 'US',
  };
  if (event.data.address) address.streetAddress = event.data.address;
  const status = event.data.eventStatus ?? 'scheduled';
  const attendance = event.data.attendanceMode ?? (event.data.streamUrl ? 'mixed' : 'offline');
  const node: Record<string, unknown> = {
    '@type': 'Event',
    '@id': `${page}#event`,
    name: event.data.title,
    description: event.data.summary,
    startDate: schemaDate(event.data.start, allDay),
    url: page,
    location: {
      '@type': 'Place',
      name: event.data.venue,
      address,
    },
  };
  const hostName = (event.data.organizer || event.data.venue || '').trim();
  node.organizer = hostName ? { '@type': 'Organization', name: hostName } : { '@id': orgId };
  if (eventStatusUrl[status]) node.eventStatus = eventStatusUrl[status];
  if (attendanceUrl[attendance]) node.eventAttendanceMode = attendanceUrl[attendance];
  node.endDate = eventEndDate(event);
  node.image = [absolute(event.data.image || brandedShareImage)];
  const offers = eventOffers(event.data.cost, event.data.ticketUrl || page, offerValidFrom(event));
  if (offers) node.offers = offers;
  if (costIsFree(event.data.cost)) node.isAccessibleForFree = true;
  const performers = performerNames(event.data.performer);
  if (performers.length === 1) node.performer = { '@type': 'Person', name: performers[0] };
  else if (performers.length > 1) node.performer = performers.map((name) => ({ '@type': 'Person', name }));
  else if (hostName) node.performer = { '@type': 'Organization', name: hostName };
  return node;
}

function personNode(person: { slug: string; name: string; jobTitle?: string; description?: string; ai?: boolean }) {
  const tag = aiTag(person);
  return {
    '@type': 'Person',
    name: person.name,
    url: absolute(`/authors/${person.slug}`),
    image: absolute(authorPortrait(person.slug)),
    ...(person.jobTitle ? { jobTitle: person.jobTitle } : {}),
    ...(person.description ? { description: person.description } : {}),
    ...(tag ? { disambiguatingDescription: tag } : {}),
  };
}

/** Guides and other non-news pages. A news story uses storyAuthor instead, so an omitted byline still names a person. */
export function articleAuthor(slug: string | undefined) {
  const person = authorBySlug(slug);
  if (!person) return { '@type': 'Organization', name: 'Bastropia desk', url: absolute('/staff') };
  return personNode(person);
}

export function newsImage(path: string, size?: { width: number; height: number }) {
  return {
    '@type': 'ImageObject',
    url: absolute(path),
    ...(size?.width && size?.height ? { width: size.width, height: size.height } : {}),
  };
}

/** Share image for a story. A photo at least 1200px wide is used. Otherwise the branded card, so none are missing. */
export const brandedShareImage = '/brand/og.png';

export function articleImage(path?: string, size?: { width: number; height: number }) {
  const wideEnough = Boolean(path) && (!size?.width || size.width >= 1200);
  if (path && wideEnough) {
    return {
      path,
      width: size?.width,
      height: size?.height,
    };
  }
  return { path: brandedShareImage, width: 1200, height: 630 };
}

function hostedStoryMp4(video: NonNullable<CollectionEntry<'news'>['data']['video']>) {
  if ('youtube' in video && video.youtube) return '';
  const src = ('mp4' in video ? video.mp4 : undefined) || ('src' in video ? video.src : undefined) || '';
  return /^https:\/\/media\.bastropia\.com\/.+\.mp4(?:$|\?)/i.test(src) ? src : '';
}

function storyVideo(story: CollectionEntry<'news'>) {
  const video = story.data.video;
  if (!video) return undefined;
  const name = video.title?.trim() || story.data.title;
  const description = video.caption?.trim() || story.data.description;
  if ('youtube' in video && isVideoId(video.youtube)) {
    return {
      '@type': 'VideoObject' as const,
      name,
      description,
      thumbnailUrl: [`https://i.ytimg.com/vi/${video.youtube}/hqdefault.jpg`],
      uploadDate: schemaDate(story.data.pubDate),
      embedUrl: videoEmbed(video.youtube),
      contentUrl: `https://www.youtube.com/watch?v=${video.youtube}`,
      publisher: { '@id': orgId },
    };
  }
  const hosted = hostedStoryMp4(video);
  if (!hosted) return undefined;
  const poster = 'poster' in video ? video.poster?.trim() : '';
  const duration = 'durationSeconds' in video ? video.durationSeconds : undefined;
  return {
    '@type': 'VideoObject' as const,
    name,
    description,
    thumbnailUrl: poster ? [poster] : undefined,
    uploadDate: schemaDate(story.data.pubDate),
    contentUrl: hosted,
    ...(duration ? { duration: `PT${Math.round(duration)}S` } : {}),
    publisher: { '@id': orgId },
  };
}

function articleAbstract(story: CollectionEntry<'news'>): string {
  const facts = story.data.keyFacts?.map((fact) => fact.trim()).filter(Boolean) ?? [];
  if (facts.length) return facts.join(' ');
  return (story.data.stats ?? [])
    .map((stat) => [stat.value, stat.label, stat.note].map((part) => part?.trim() ?? '').filter(Boolean).join(' '))
    .filter(Boolean)
    .join(' ');
}

export function newsNode(story: CollectionEntry<'news'>, size?: { width: number; height: number }) {
  const path = `/news/${story.id}`;
  const abstract = articleAbstract(story);
  const share = articleImage(story.data.image, size);
  const clip = storyVideo(story);
  return {
    '@type': 'NewsArticle',
    '@id': `${absolute(path)}#article`,
    headline: story.data.title,
    description: story.data.description,
    ...(abstract ? { abstract } : {}),
    datePublished: schemaDate(story.data.pubDate),
    dateModified: schemaDate(story.data.updated ?? story.data.pubDate),
    articleSection: story.data.place,
    inLanguage: 'en-US',
    isAccessibleForFree: true,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${absolute(path)}#webpage`,
      url: absolute(path),
    },
    image: [newsImage(share.path, share.width && share.height ? { width: share.width, height: share.height } : undefined)],
    dateline: story.data.place,
    author: personNode(storyAuthor(story.id, story.data.author)),
    editor: personNode(authorBySlug(editorSlug)!),
    publisher: {
      '@type': 'NewsMediaOrganization',
      name: siteName,
      url: `${siteUrl}/`,
      logo: publisherLogo(),
      ...publisherPolicies(),
    },
    speakable: {
      '@type': 'SpeakableSpecification',
      cssSelector: ['h1.story-name', '.story-lede'],
    },
    ...(story.data.sourceUrl ? { isBasedOn: story.data.sourceUrl } : {}),
    ...(clip ? { video: clip } : {}),
  };
}

export function dailyVideoNode(video: { videoId: string; title: string; published?: string }) {
  const title = video.title.trim();
  if (!title || !/^[\w-]{11}$/.test(video.videoId)) return undefined;
  const published = video.published && !Number.isNaN(Date.parse(video.published)) ? video.published : '';
  return {
    '@type': 'VideoObject',
    name: title,
    description: `${title}. ${dailyFeatureDek(title)}`,
    thumbnailUrl: [`https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`],
    ...(published ? { uploadDate: published } : {}),
    embedUrl: videoEmbed(video.videoId),
    contentUrl: `https://www.youtube.com/watch?v=${video.videoId}`,
    publisher: { '@id': orgId },
  };
}

function tidy(value: string) {
  return (value || '').replace(/\s+/g, ' ').trim();
}

/** Meta description built only from fields already stored on the listing. */
export function listingSummary(business: {
  category: string;
  city: string;
  details: string;
  phone: string;
  address: string;
  hours: string;
  daily_special: string;
}) {
  const details = tidy(business.details);
  const base = details || `${tidy(business.category)} in ${tidy(business.city)}.`;
  const extras = [business.address, business.phone, business.hours, business.daily_special]
    .map(tidy)
    .filter((value) => value && !base.toLowerCase().includes(value.toLowerCase()));
  let text = base;
  for (const extra of extras) {
    const next = `${text} ${extra}`;
    if (next.length <= 160) text = next;
  }
  if (text.length <= 160) return text;
  const cut = text.slice(0, 157);
  const space = cut.lastIndexOf(' ');
  return `${(space > 100 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

function listingSchemaDescription(business: {
  category: string;
  city: string;
  details: string;
  phone: string;
  address: string;
  hours: string;
  daily_special: string;
}) {
  const details = tidy(business.details);
  if (details.length >= 80) return details;
  return listingSummary(business);
}

export function directoryBusiness(business: {
  slug: string;
  name: string;
  category: string;
  details: string;
  phone: string;
  website: string;
  address: string;
  city: string;
  areas: string;
  hours: string;
  daily_special: string;
}, mapsExtra: Record<string, unknown> = {}) {
  const path = `/${business.slug}`;
  const digits = business.phone.replace(/\D/g, '');
  const telephone = digits.length === 10 ? `+1${digits}` : digits.length === 11 ? `+${digits}` : '';
  const areas = business.areas.split(',').map((name) => name.trim()).filter(Boolean);
  const hours = tidy(business.hours);
  const map = mapsSearchUrl(business.address);
  return {
    '@type': 'LocalBusiness',
    '@id': `${absolute(path)}#business`,
    name: business.name,
    description: listingSchemaDescription(business),
    url: absolute(path),
    ...(telephone ? { telephone } : {}),
    ...(business.website ? { sameAs: [business.website] } : {}),
    ...(map ? { hasMap: map } : {}),
    ...(hours ? { openingHours: hours } : mapsExtra.openingHours ? { openingHours: mapsExtra.openingHours } : {}),
    ...(mapsExtra.aggregateRating ? { aggregateRating: mapsExtra.aggregateRating } : {}),
    address: {
      '@type': 'PostalAddress',
      ...(business.address ? { streetAddress: business.address } : {}),
      addressLocality: business.city,
      addressRegion: 'TX',
      addressCountry: 'US',
    },
    areaServed: (areas.length ? areas : [business.city]).map((name) => ({ '@type': 'AdministrativeArea', name })),
  };
}

const churchConfirm = 'Times from a third-party listing; confirm with the church.';

export function churchDirectory(list: Church[]) {
  return {
    '@type': 'ItemList',
    name: 'Bastrop County church directory',
    numberOfItems: list.length,
    itemListElement: list.map((church, index) => {
      const url = church.website || church.facebook;
      const telephone = phoneLinks(church.phone)[0]?.href.replace(/^tel:/, '') ?? '';
      const sameAs = church.facebook && church.facebook !== url ? [church.facebook] : undefined;
      const schedule = [church.worshipTimes, church.midweekServices && `Midweek: ${church.midweekServices}`].filter(Boolean).join(' ');
      const description = [church.denomination, schedule, church.confirmWithChurch ? churchConfirm : ''].filter(Boolean).join(' ');
      return {
        '@type': 'ListItem',
        position: index + 1,
        item: {
          '@type': ['Church', 'PlaceOfWorship'],
          name: church.name,
          ...(url ? { url } : {}),
          ...(telephone ? { telephone } : {}),
          ...(sameAs ? { sameAs } : {}),
          ...(description ? { description } : {}),
          address: {
            '@type': 'PostalAddress',
            ...(church.streetAddress ? { streetAddress: church.streetAddress } : {}),
            ...(church.city ? { addressLocality: church.city } : {}),
            ...(church.state ? { addressRegion: church.state } : {}),
            ...(church.zip ? { postalCode: church.zip } : {}),
            addressCountry: 'US',
          },
        },
      };
    }),
  };
}

export function localBusiness(business: {
  slug: string;
  name: string;
  summary: string;
  phoneHref?: string;
  email?: string;
  shareImage: string;
  website: string;
  schemaType: string;
  sameAs: string[];
  areas: string[];
  address: { locality: string; region: string; postalCode?: string };
  geo?: { latitude: number; longitude: number };
  openingHours?: { days: string[]; opens: string; closes: string };
  hours?: string;
}, mapsExtra: Record<string, unknown> = {}) {
  const path = `/${business.slug}`;
  return {
    '@type': business.schemaType,
    '@id': `${absolute(path)}#business`,
    name: business.name,
    description: business.summary,
    url: absolute(path),
    ...(business.phoneHref ? { telephone: business.phoneHref.replace('tel:', '') } : {}),
    email: business.email,
    image: absolute(business.shareImage),
    address: {
      '@type': 'PostalAddress',
      addressLocality: business.address.locality,
      addressRegion: business.address.region,
      postalCode: business.address.postalCode,
      addressCountry: 'US',
    },
    ...(business.geo
      ? { geo: { '@type': 'GeoCoordinates', latitude: business.geo.latitude, longitude: business.geo.longitude } }
      : {}),
    areaServed: business.areas.map((name) => ({ '@type': 'AdministrativeArea', name })),
    ...(business.openingHours
      ? {
          openingHoursSpecification: {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: business.openingHours.days,
            opens: business.openingHours.opens,
            closes: business.openingHours.closes,
          },
        }
      : mapsExtra.openingHours
        ? { openingHours: mapsExtra.openingHours }
        : {}),
    ...(mapsExtra.aggregateRating ? { aggregateRating: mapsExtra.aggregateRating } : {}),
    sameAs: [business.website, ...business.sameAs.filter((url) => url !== business.website)],
  };
}

export function guideNode(guide: {
  id: string;
  data: {
    title: string;
    description: string;
    updated: Date;
    keyFacts?: string[];
    heroImage?: string;
  };
}) {
  const path = `/guides/${guide.id}`;
  const facts = guide.data.keyFacts?.map((fact) => fact.trim()).filter(Boolean) ?? [];
  return {
    '@type': 'Article',
    '@id': `${absolute(path)}#article`,
    headline: guide.data.title,
    description: guide.data.description,
    ...(facts.length ? { abstract: facts.join(' ') } : {}),
    datePublished: schemaDate(guide.data.updated),
    dateModified: schemaDate(guide.data.updated),
    inLanguage: 'en-US',
    isAccessibleForFree: true,
    mainEntityOfPage: absolute(path),
    ...(guide.data.heroImage ? { image: [absolute(guide.data.heroImage)] } : {}),
    author: articleAuthor(undefined),
    publisher: { '@id': orgId },
    speakable: {
      '@type': 'SpeakableSpecification',
      cssSelector: ['.page-head h1', '.direct-answer'],
    },
  };
}

export function faqPage(path: string, faqs: { q: string; a: string }[]) {
  return {
    '@type': 'FAQPage',
    '@id': `${absolute(path)}#faq`,
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };
}

export function noticeNode(update: CollectionEntry<'updates'>) {
  const path = `/government/${update.id}`;
  return {
    '@type': 'Article',
    '@id': `${absolute(path)}#article`,
    headline: update.data.title,
    description: update.data.description,
    datePublished: schemaDate(update.data.pubDate),
    inLanguage: 'en-US',
    mainEntityOfPage: absolute(path),
    author: { '@type': 'Organization', name: update.data.agency },
    publisher: { '@id': orgId },
    isBasedOn: update.data.sourceUrl,
  };
}
