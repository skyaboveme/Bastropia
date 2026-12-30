import assert from 'node:assert/strict';
import test from 'node:test';
import type { CollectionEntry } from 'astro:content';
import { articleAuthor, dailyVideoNode, eventNode, eventOffers, faqPage, graph, guideNode, newsNode, organization, stringify } from './schema.ts';

const start = new Date('2026-11-21T18:00:00-06:00');

function event(data: Partial<CollectionEntry<'events'>['data']> = {}): CollectionEntry<'events'> {
  return {
    id: 'sample-night',
    data: {
      title: 'Sample night',
      summary: 'A listing used by the schema test.',
      start,
      schedule: 'timed',
      city: 'Bastrop',
      venue: 'Main Street',
      category: 'music',
      cost: 'See the listing',
      tier: 'community',
      ...data,
    },
  } as CollectionEntry<'events'>;
}

test('a vague cost omits the offer instead of inventing a ticket price', () => {
  const unknown = eventOffers('See the listing', 'https://bastropia.com/events/sample-night');
  assert.equal(unknown, undefined);
  const included = eventOffers('Included with museum admission', 'https://bastropia.com/events/sample-night');
  assert.equal(included, undefined);
});

test('free, public meetings, and priced costs become offers', () => {
  const free = eventOffers('Free for spectators', 'https://example.test/e');
  assert.equal(free && 'price' in free ? free.price : '', '0');
  const meeting = eventOffers('Public meeting', 'https://example.test/e');
  assert.equal(meeting && 'price' in meeting ? meeting.price : '', '0');
  const zero = eventOffers('0', 'https://example.test/e');
  assert.equal(zero && 'price' in zero ? zero.price : '', '0');
  const bare = eventOffers('15', 'https://example.test/e');
  assert.equal(bare && 'price' in bare ? bare.price : '', '15');
  const priced = eventOffers('$15 adult, $10 child or student', 'https://example.test/e');
  assert.equal(priced?.['@type'], 'AggregateOffer');
  assert.equal(priced && 'lowPrice' in priced ? priced.lowPrice : '', '10');
  assert.equal(priced && 'highPrice' in priced ? priced.highPrice : '', '15');
});

test('event schema keeps known fields and fills url, offers, and endDate', () => {
  const plain = eventNode(event());
  assert.equal(plain.url, 'https://bastropia.com/events/sample-night');
  assert.equal(plain.eventStatus, 'https://schema.org/EventScheduled');
  assert.equal(plain.eventAttendanceMode, 'https://schema.org/OfflineEventAttendanceMode');
  assert.equal(typeof plain.endDate, 'string');
  assert.match(String(plain.endDate), /^2026-11-21T20:00:00-06:00$/);
  assert.equal('offers' in plain, false);
  assert.equal('isAccessibleForFree' in plain, false);
  assert.deepEqual(plain.performer, { '@type': 'Organization', name: 'Main Street' });
  assert.deepEqual(plain.organizer, { '@type': 'Organization', name: 'Main Street' });
  assert.deepEqual(plain.image, ['https://bastropia.com/brand/og.png']);

  const allDay = eventNode(event({ schedule: 'all-day', start: new Date('2026-11-21T00:00:00-06:00') }));
  assert.equal(allDay.startDate, '2026-11-21');
  assert.equal(allDay.endDate, '2026-11-21');

  const ticketed = eventNode(event({ ticketUrl: 'https://tickets.example.test/sample-night', cost: '$12', published: start }));
  assert.equal((ticketed.offers as { price: string; url: string }).price, '12');
  assert.equal((ticketed.offers as { url: string }).url, 'https://tickets.example.test/sample-night');
  assert.equal((ticketed.offers as { validFrom: string }).validFrom, '2026-11-21T18:00:00-06:00');

  const rich = eventNode(
    event({
      end: new Date('2026-11-21T20:00:00-06:00'),
      cost: 'Free',
      published: new Date('2026-11-01T12:00:00-06:00'),
      performer: 'The House Band',
      streamUrl: 'https://example.test/live',
      eventStatus: 'postponed',
    }),
  );
  assert.equal(typeof rich.endDate, 'string');
  assert.equal((rich.offers as { price: string }).price, '0');
  assert.equal((rich.offers as { validFrom: string }).validFrom, '2026-11-01T12:00:00-06:00');
  assert.equal(rich.isAccessibleForFree, true);
  assert.deepEqual(rich.performer, { '@type': 'Person', name: 'The House Band' });
  assert.equal(rich.eventAttendanceMode, 'https://schema.org/MixedEventAttendanceMode');
  assert.equal(rich.eventStatus, 'https://schema.org/EventPostponed');
});

test('a guide byline stays the desk, and a news byline defaults by story type', () => {
  assert.deepEqual(articleAuthor(undefined), {
    '@type': 'Organization',
    name: 'Bastropia desk',
    url: 'https://bastropia.com/staff',
  });
  assert.equal(articleAuthor('not-a-person')['@type'], 'Organization');
  assert.equal(articleAuthor('ben-caxton').name, 'Ben Caxton');
  assert.equal(articleAuthor('ben-caxton').image, 'https://bastropia.com/images/authors/ben-caxton.jpg');

  const story = {
    id: 'bridge',
    data: {
      title: 'Bridge opens',
      description: 'The bridge opens after repairs.',
      pubDate: new Date('2026-11-01T08:00:00-06:00'),
      place: 'Bastrop',
    },
  } as CollectionEntry<'news'>;
  const regular = newsNode(story);
  assert.equal(regular.author['@type'], 'Person');
  assert.equal(regular.author.name, 'Ben Caxton');
  assert.equal(regular.author.url, 'https://bastropia.com/authors/ben-caxton');
  assert.match(regular.author.description, /reporter for Bastropia/);
  assert.equal(regular.author.jobTitle, 'Reporter');
  assert.equal(regular.author.disambiguatingDescription, 'SI Correspondent');
  assert.equal(regular.editor.disambiguatingDescription, 'SI Correspondent');
  assert.equal(regular.editor.name, 'Michael Smith');
  assert.equal(regular.isAccessibleForFree, true);
  assert.equal(regular.publisher.name, 'Bastropia');
  assert.equal(regular.publisher.url, 'https://bastropia.com/');
  assert.equal(regular.publisher.publishingPrinciples, 'https://bastropia.com/editorial-policy');
  assert.equal(regular.publisher.ethicsPolicy, 'https://bastropia.com/editorial-policy');
  assert.equal(regular.publisher.correctionsPolicy, 'https://bastropia.com/corrections-policy');
  assert.equal(regular.publisher.ownershipFundingInfo, 'https://bastropia.com/about');
  assert.equal(regular.mainEntityOfPage.url, 'https://bastropia.com/news/bridge');
  assert.equal(regular.dateModified, regular.datePublished);
  assert.equal((regular.image as { url: string }[])[0].url, 'https://bastropia.com/brand/og.png');
  assert.equal(regular.publisher.logo.url, 'https://bastropia.com/brand/logo.png');

  const daily = newsNode({ ...story, id: 'bastropia-daily-2026-11-26' });
  assert.equal(daily.author.name, 'Michael Smith');
  assert.equal(daily.author.url, 'https://bastropia.com/authors/michael-smith');

  const named = newsNode({ ...story, data: { ...story.data, author: 'michael-smith' } });
  assert.equal(named.author.name, 'Michael Smith');

  const duke = newsNode({ ...story, data: { ...story.data, author: 'larry-duke' } });
  assert.equal(duke.author.name, 'Larry Duke');
  assert.equal(duke.author.url, 'https://bastropia.com/authors/larry-duke');
  assert.equal(duke.author.jobTitle, 'Reporter');
  assert.equal(duke.editor.name, 'Michael Smith');

  const org = organization();
  assert.equal(org['@type'], 'NewsMediaOrganization');
  assert.equal(org.publishingPrinciples, 'https://bastropia.com/editorial-policy');
  assert.equal(org.correctionsPolicy, 'https://bastropia.com/corrections-policy');
  assert.equal(org.ethicsPolicy, 'https://bastropia.com/editorial-policy');
  assert.equal(org.masthead, 'https://bastropia.com/staff');
  assert.equal(org.ownershipFundingInfo, 'https://bastropia.com/about');
  assert.equal(org.email, 'news@bastropia.com');
  assert.equal(org.contactPoint.email, 'news@bastropia.com');
  assert.equal(org.contactPoint.url, 'https://bastropia.com/contact');
  assert.equal(org.founder.name, 'Steve Gibson');
  assert.deepEqual(org.address, {
    '@type': 'PostalAddress',
    addressLocality: 'Rosanky',
    addressRegion: 'TX',
    postalCode: '78953',
    addressCountry: 'US',
  });
});

test('an updated date and key facts land on the article', () => {
  const story = {
    id: 'bridge',
    data: {
      title: 'Bridge opens',
      description: 'The bridge opens after repairs.',
      pubDate: new Date('2026-11-01T08:00:00-06:00'),
      updated: new Date('2026-11-20T09:00:00-06:00'),
      place: 'Bastrop',
      keyFacts: ['Reopens Dec. 3', 'SH 150 at the river'],
      image: '/images/news/bridge.jpg',
    },
  } as CollectionEntry<'news'>;
  const node = newsNode(story, { width: 1600, height: 900 });
  assert.notEqual(node.dateModified, node.datePublished);
  assert.equal(node.abstract, 'Reopens Dec. 3 SH 150 at the river');
  assert.equal(node.author['@type'], 'Person');
  assert.equal(node.author.name, 'Ben Caxton');
  assert.equal((node.image as { url: string }[])[0].url, 'https://bastropia.com/images/news/bridge.jpg');
  const image = (node.image as { width: number; height: number }[])[0];
  assert.equal(image.width, 1600);
  assert.equal(image.height, 900);
});

test('a story without an updated date still publishes dateModified and a share image', () => {
  const story = {
    id: 'bridge',
    data: {
      title: 'Bridge opens',
      description: 'The bridge opens after repairs.',
      pubDate: new Date('2026-11-01T08:00:00-06:00'),
      place: 'Bastrop',
    },
  } as CollectionEntry<'news'>;
  const node = newsNode(story);
  assert.equal(node.dateModified, node.datePublished);
  assert.equal((node.image as { url: string }[])[0].url, 'https://bastropia.com/brand/og.png');
  assert.equal((node.image as { width: number }[])[0].width, 1200);
  const narrow = newsNode(
    { ...story, data: { ...story.data, image: '/images/news/small.jpg' } },
    { width: 800, height: 600 },
  );
  assert.equal((narrow.image as { url: string }[])[0].url, 'https://bastropia.com/brand/og.png');
  const parsed = JSON.parse(stringify(graph([node, faqPage('/bastrop-county-facts', [{ q: 'Who is the county seat?', a: 'Bastrop.' }])]))) as {
    '@graph': { '@type': string }[];
  };
  assert.deepEqual(parsed['@graph'].map((item) => item['@type']), ['NewsArticle', 'FAQPage']);
});

test('stats fill the abstract only when the story has no key facts', () => {
  const story = {
    id: 'plant',
    data: {
      title: 'Plant grows',
      description: 'A plant.',
      pubDate: new Date('2026-11-21T06:00:00-06:00'),
      place: 'Bastrop',
      stats: [{ value: '$100 million', label: 'private investment', note: 'Announced Nov. 17' }],
    },
  } as CollectionEntry<'news'>;
  assert.equal(newsNode(story).abstract, '$100 million private investment Announced Nov. 17');
  const both = newsNode({
    ...story,
    data: { ...story.data, keyFacts: ['Keeps the written facts'] },
  } as CollectionEntry<'news'>);
  assert.equal(both.abstract, 'Keeps the written facts');
});

test('a guide article carries the updated date and an FAQ page when questions exist', () => {
  const guide = guideNode({
    id: 'moving-to-bastrop-county',
    data: {
      title: 'Moving to Bastrop County',
      description: 'Towns, schools, and the tax office.',
      updated: new Date('2026-11-22T12:00:00-06:00'),
      keyFacts: ['Three city halls', 'Four school districts'],
    },
  });
  assert.equal(guide['@type'], 'Article');
  assert.equal(guide.headline, 'Moving to Bastrop County');
  assert.equal(guide.dateModified, guide.datePublished);
  assert.equal(guide.abstract, 'Three city halls Four school districts');
  assert.equal(guide.author['@type'], 'Organization');
  assert.equal(guide.mainEntityOfPage, 'https://bastropia.com/guides/moving-to-bastrop-county');
  const faq = faqPage('/guides/moving-to-bastrop-county', [{ q: 'Who bills the tax?', a: 'The county tax office.' }]);
  assert.equal(faq['@type'], 'FAQPage');
  assert.equal(faq.mainEntity[0].acceptedAnswer.text, 'The county tax office.');
});

test('a story video is a privacy-friendly YouTube object', () => {
  const story = {
    id: 'faith',
    data: {
      title: 'Faith map',
      description: 'Who was counted.',
      pubDate: new Date('2026-12-06T14:00:00-06:00'),
      place: 'Bastrop County',
      video: {
        youtube: 'qrhLhiW4k4c',
        vertical: true,
        title: 'How Bastrop County Worships: 2020 Religion Census',
        heading: 'Watch: the census in 60 seconds',
        caption: 'AI-generated narration. Photos credited on screen.',
      },
    },
  } as CollectionEntry<'news'>;
  const node = newsNode(story);
  const video = node.video as {
    '@type': string;
    name: string;
    description: string;
    embedUrl: string;
    contentUrl: string;
    thumbnailUrl: string[];
  };
  assert.equal(video['@type'], 'VideoObject');
  assert.equal(video.name, 'How Bastrop County Worships: 2020 Religion Census');
  assert.equal(video.description, 'AI-generated narration. Photos credited on screen.');
  assert.equal(video.embedUrl, 'https://www.youtube-nocookie.com/embed/qrhLhiW4k4c?rel=0');
  assert.equal(video.contentUrl, 'https://www.youtube.com/watch?v=qrhLhiW4k4c');
  assert.ok(video.thumbnailUrl[0]?.includes('qrhLhiW4k4c'));
  const plain = newsNode({ ...story, data: { ...story.data, video: undefined } });
  assert.equal('video' in plain, false);
});

test('a hosted story reel is a VideoObject with the MP4 and poster', () => {
  const story = {
    id: 'spacex-garage',
    data: {
      title: 'SpaceX garage',
      description: 'A hosted vertical reel.',
      pubDate: new Date('2026-12-20T06:30:00-06:00'),
      place: 'Bastrop',
      video: {
        mp4: 'https://media.bastropia.com/shows/story-videos/spacex-garage-reel.mp4',
        poster: 'https://media.bastropia.com/posters/story-videos/spacex-garage.jpg',
        durationSeconds: 44,
        vertical: true,
        title: 'SpaceX garage reel',
      },
    },
  } as CollectionEntry<'news'>;
  const node = newsNode(story);
  const video = node.video as {
    '@type': string;
    name: string;
    contentUrl: string;
    thumbnailUrl?: string[];
    duration?: string;
  };
  assert.equal(video['@type'], 'VideoObject');
  assert.equal(video.name, 'SpaceX garage reel');
  assert.equal(video.contentUrl, 'https://media.bastropia.com/shows/story-videos/spacex-garage-reel.mp4');
  assert.equal(video.thumbnailUrl?.[0], 'https://media.bastropia.com/posters/story-videos/spacex-garage.jpg');
  assert.equal(video.duration, 'PT44S');
});

test('a daily video uses the YouTube fields already on the record', () => {
  const node = dailyVideoNode({
    videoId: 'abcdefghijk',
    title: 'Bastropia Daily | Saturday',
    published: '2026-11-21T13:44:53+00:00',
  });
  assert.equal(node?.name, 'Bastropia Daily | Saturday');
  assert.equal(node?.description, "Bastropia Daily | Saturday. This morning's newest episode from the Bastropia YouTube channel.");
  assert.equal(node?.uploadDate, '2026-11-21T13:44:53+00:00');
  assert.equal(node?.embedUrl, 'https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0');
  assert.equal(node?.contentUrl, 'https://www.youtube.com/watch?v=abcdefghijk');
  assert.ok(String(node?.thumbnailUrl).includes('abcdefghijk'));
  assert.equal(dailyVideoNode({ videoId: 'short', title: 'Nope' }), undefined);
});
