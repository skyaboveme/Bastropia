import { elections2027, voteDeadlines2027, voteLinks } from '../data/vote2027.ts';
import { eventKey } from './time.ts';

export function upcomingVoteDeadlines(now = new Date()) {
  const today = eventKey(now);
  const next = voteDeadlines2027.find((item) => item.date >= today);
  return voteDeadlines2027.map((item) => ({
    ...item,
    past: item.date < today,
    next: item.id === next?.id,
  }));
}

export function nextElection(now = new Date()) {
  const today = eventKey(now);
  return elections2027.find((item) => item.electionDay >= today) ?? elections2027[elections2027.length - 1];
}

export function voteAnswer(now = new Date()) {
  const next = nextElection(now);
  return `Texas has no primary in 2027. The next statewide uniform dates are the May 1, 2027 local election and the November 2, 2027 constitutional amendment election. For ${next.name}, register by ${next.registerBy}. Polling places and sample ballots come from Bastrop County Elections, not from this page.`;
}

export function voteFaqs() {
  return [
    {
      q: 'When is the next election in Bastrop County?',
      a: 'The Secretary of State lists May 1, 2027 as the uniform election date for cities, school districts, and other local offices, and November 2, 2027 as the constitutional amendment election. Confirm with Bastrop County Elections closer to the date.',
    },
    {
      q: 'When is the voter registration deadline?',
      a: 'Texas requires registration by the 30th day before Election Day. For May 1, 2027 that date is April 1, 2027. For November 2, 2027 it is October 4, 2027.',
    },
    {
      q: 'What ID do I need to vote in Texas?',
      a: 'VoteTexas lists seven acceptable photo IDs. If you do not have one and cannot reasonably obtain one, you may show a supporting ID and fill out a Reasonable Impediment Declaration. The full list is on votetexas.gov.',
    },
    {
      q: 'Where do I find my polling place?',
      a: `Bastrop County Elections posts polling places and sample ballots. This page does not invent locations. Start at ${voteLinks.county}.`,
    },
  ];
}
