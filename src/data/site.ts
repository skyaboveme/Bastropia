export const siteName = 'Bastropia';

/** Newsroom inbox for tips, corrections, and advertising. */
export const newsroomEmail = 'news@bastropia.com';

export const siteUrl = 'https://bastropia.com';

export const siteDescription =
  'Everything in Bastrop County, Texas: events, news, weather, burn bans, public meetings, and local services.';

export const facebookPage = 'https://www.facebook.com/bastropia';

/** Site links use the Page. The group is not a separate destination on the site. */
export const facebookGroup = facebookPage;

/** Numeric id of the Bastropia Facebook Page. */
export const facebookPageId = '1316227381581319';

/** Approximate public member count. Update when the Facebook group page changes. */
export const facebookGroupMembers = 98;

export const facebookGroupReason =
  'Neighbors posting county news, weekend plans, roads, and burn bans.';

export const youtubeChannel = 'https://www.youtube.com/@Bastropia';

/** Bastropia Daily, the Spotify show. */
export const spotifyShow = 'https://open.spotify.com/show/2gRH3owTc2uWaZ3oM9zvC6';

export const instagramProfile = 'https://www.instagram.com/bastropiatx/';

/** Kit form “Newsletter site”. Every signup is added here, then tagged Daily and Weekly. */
export const newsletterFormId = 9966284;

/** Kit tag “Newsletter: Daily”. */
export const newsletterDailyTagId = 24027722;

/** Kit tag “Newsletter: Weekly”. */
export const newsletterWeeklyTagId = 24027723;

/**
 * Form 9966284 activates subscribers immediately, so no confirm click is required.
 * Flip this when that form’s double opt-in is turned on in Kit.
 * The signup form finishes on /thanks. Kit’s confirm-email redirect, once
 * double opt-in is on, should be https://bastropia.com/welcome.
 * A confirmed directory claim email should land on https://bastropia.com/directory/confirmed.
 */
export const newsletterDoubleOptIn = false;

/** Formspree inbox for desk forms that are not Kit (events, businesses, ads, upgrades, tips). */
export const formspreeEndpoint = 'https://formspree.io/f/xyewgorw';
export const formspreeFormId = 'xyewgorw';

export const newsletterHeading = "Bastrop's news before your coffee gets cold";

export const newsletterOffer =
  "Free, every morning: today's weather, the top local stories, the daily video, and weekend events. No spam. Unsubscribe anytime.";

/** Kit tag created for new-resident guide signups. */
export const newsletterNewResidentTagId = 25696354;

export const countySeat = {
  name: 'Bastrop',
  address: '804 Pecan Street, Bastrop, TX 78602',
};
