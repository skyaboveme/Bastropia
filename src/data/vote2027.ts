/**
 * 2027 Texas election dates from the Secretary of State.
 * Source: https://www.sos.texas.gov/elections/important-election-dates
 * Checked 2026-12-29. November dates are marked subject to the 2027 session.
 */
export const vote2027Checked = '2026-12-29';
export const vote2027Source = {
  title: 'Texas Secretary of State important election dates',
  url: 'https://www.sos.texas.gov/elections/important-election-dates',
};

export const voteLinks = {
  voteTexas: 'https://www.votetexas.gov/',
  register: 'https://www.votetexas.gov/register-to-vote/',
  id: 'https://www.votetexas.gov/voting/need-id.html',
  lookup: 'https://goelect.txelections.civixapps.com/ivis-mvp-ui/',
  county: 'https://www.bastropvotes.org/',
  countySchedule: 'https://www.bastropvotes.org/voting-schedule/',
};

export type VoteDeadline = {
  id: string;
  date: string;
  title: string;
  detail: string;
};

export const elections2027 = [
  {
    id: 'may-2027',
    name: 'May 1, 2027 uniform election',
    kind: 'Local: cities, school districts, and other local measures',
    electionDay: '2027-05-01',
    registerBy: '2027-04-01',
    earlyStart: '2027-04-19',
    earlyEnd: '2027-04-27',
    mailApplyBy: '2027-04-20',
    note: 'Texas has no primary in 2027. This is the May uniform date for local offices.',
    sourceUrl: vote2027Source.url,
  },
  {
    id: 'nov-2027',
    name: 'November 2, 2027 uniform election',
    kind: 'Constitutional amendment election and other local measures',
    electionDay: '2027-11-02',
    registerBy: '2027-10-04',
    earlyStart: '2027-10-21',
    earlyEnd: '2027-11-01',
    mailApplyBy: '2027-10-22',
    note: 'The Secretary of State lists these November 2027 dates as subject to changes from the 2027 legislative session.',
    sourceUrl: vote2027Source.url,
  },
] as const;

export const voteDeadlines2027: VoteDeadline[] = [
  {
    id: 'may-register',
    date: '2027-04-01',
    title: 'Register for the May 1 election',
    detail: 'Last day to register to vote for the May 1, 2027 uniform election.',
  },
  {
    id: 'may-early',
    date: '2027-04-19',
    title: 'Early voting starts for May',
    detail: 'Early voting by personal appearance runs April 19 through April 27, 2027.',
  },
  {
    id: 'may-mail',
    date: '2027-04-20',
    title: 'Mail-ballot application for May',
    detail: 'Last day to apply for a ballot by mail. The application must be received, not merely postmarked.',
  },
  {
    id: 'may-day',
    date: '2027-05-01',
    title: 'May 1, 2027 election day',
    detail: 'Uniform election date for cities, ISDs, and other local political subdivisions.',
  },
  {
    id: 'nov-register',
    date: '2027-10-04',
    title: 'Register for the November 2 election',
    detail: 'Last day to register to vote for the November 2, 2027 election.',
  },
  {
    id: 'nov-early',
    date: '2027-10-21',
    title: 'Early voting starts for November',
    detail: 'The SOS calendar lists October 21 as the first day of early voting under SB 2753.',
  },
  {
    id: 'nov-mail',
    date: '2027-10-22',
    title: 'Mail-ballot application for November',
    detail: 'Last day to apply for a ballot by mail. Received, not postmarked.',
  },
  {
    id: 'nov-day',
    date: '2027-11-02',
    title: 'November 2, 2027 election day',
    detail: 'Constitutional amendment election date. Confirm later if the Legislature changes the calendar.',
  },
];
