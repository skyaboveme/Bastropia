import { taxDeadlines, type TaxDeadline } from '../data/propertyTax.ts';
import { eventKey } from './time.ts';

export type DatedDeadline = TaxDeadline & {
  date: string;
  year: number;
  upcoming: boolean;
  next: boolean;
};

function iso(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function datedDeadlines(now = new Date()): DatedDeadline[] {
  const today = eventKey(now);
  const year = Number(today.slice(0, 4));
  const thisYear = taxDeadlines.map((item) => ({ ...item, date: iso(year, item.month, item.day), year }));
  const cycleYear = thisYear.every((item) => item.date < today) ? year + 1 : year;
  const rows = taxDeadlines.map((item) => ({ ...item, date: iso(cycleYear, item.month, item.day), year: cycleYear }));
  const nextDate = rows.find((item) => item.date >= today)?.date;
  return rows.map((item) => ({
    ...item,
    upcoming: item.date >= today,
    next: item.date === nextDate,
  }));
}

export function nextDeadline(now = new Date()) {
  const rows = datedDeadlines(now);
  return rows.find((item) => item.next) ?? rows[0];
}

export function propertyTaxAnswer(now = new Date()) {
  const next = nextDeadline(now);
  return `Bastrop Central Appraisal District sets value and takes exemption applications. The Bastrop County Tax Assessor-Collector bills and collects. In most cases taxes are due January 31. The protest deadline is May 15 or 30 days after the notice of appraised value, whichever is later. The next date on this calendar is ${next.title} on ${next.date}.`;
}

export function propertyTaxFaqs() {
  return [
    {
      q: 'Who appraises property in Bastrop County?',
      a: 'The Bastrop Central Appraisal District appraises property and handles exemptions. The county tax office does not set value.',
    },
    {
      q: 'When is the protest deadline?',
      a: 'Texas Tax Code and the Comptroller say May 15 or 30 days after the notice of appraised value was delivered, whichever is later. Use the deadline printed on your notice.',
    },
    {
      q: 'When are Bastrop County property taxes due?',
      a: 'The Comptroller and the county tax office say that in most cases payment is due January 31. Taxes unpaid on February 1 are delinquent.',
    },
    {
      q: 'How do I apply for a homestead or over-65 exemption?',
      a: 'File with Bastrop CAD, not the Comptroller. The CAD homestead page and Form 50-114 are the application. Over-65 and disabled-person exemptions are also filed with the appraisal district.',
    },
  ];
}
