/**
 * Property-tax calendar facts from the Texas Comptroller, Bastrop CAD, and
 * the Bastrop County Tax Assessor-Collector. Dates that fall on a weekend or
 * holiday move to the next business day under Tax Code §1.06.
 */
export const propertyTaxChecked = '2026-12-29';

export const cadOffice = {
  name: 'Bastrop Central Appraisal District',
  href: 'https://bastropcad.org/',
  phone: '(512) 303-1930',
  address: '212 Jackson Street, Bastrop, TX 78602',
  exemptionsHref: 'https://bastropcad.org/exemptions/',
  homesteadHref: 'https://bastropcad.org/when-and-where-do-i-apply-for-my-homestead-exemption/',
  over65Href: 'https://bastropcad.org/over-65/',
  disabledHref: 'https://bastropcad.org/disabilities/',
  protestHref: 'https://bastropcad.org/protest-faqs/',
  noticeHref: 'https://bastropcad.org/notice-of-appraised-value/',
};

export const taxOffice = {
  name: 'Bastrop County Tax Assessor-Collector',
  href: 'https://www.bastropcounty.gov/page/co.tax_assessor',
  locationsHref: 'https://www.bastropcounty.gov/page/tac.locations',
  payHref: 'https://bastrop.propertytaxpayments.net/',
  phone: '(512) 581-7161',
  address: '211 Jackson Street, Bastrop, TX 78602',
};

export const comptroller = {
  home: 'https://comptroller.texas.gov/taxes/property-tax/',
  pay: 'https://comptroller.texas.gov/taxes/property-tax/pay/',
  protests: 'https://comptroller.texas.gov/taxes/property-tax/protests/',
  exemptions: 'https://comptroller.texas.gov/taxes/property-tax/exemptions/',
  deadlines: 'https://comptroller.texas.gov/taxes/property-tax/calendars/deadlines.php',
  valuing: 'https://comptroller.texas.gov/taxes/property-tax/valuing-property.php',
};

export type TaxDeadline = {
  id: string;
  month: number;
  day: number;
  title: string;
  detail: string;
  href: string;
};

/** Recurring statutory dates. Year is applied by the page. */
export const taxDeadlines: TaxDeadline[] = [
  {
    id: 'pay',
    month: 1,
    day: 31,
    title: 'Pay property taxes',
    detail: 'In most cases taxes are due by January 31. Unpaid taxes are delinquent on February 1.',
    href: comptroller.pay,
  },
  {
    id: 'notice-homestead',
    month: 4,
    day: 1,
    title: 'Homestead appraisal notices',
    detail: 'The chief appraiser mails residence-homestead notices of appraised value by April 1, or as soon thereafter as practicable.',
    href: comptroller.valuing,
  },
  {
    id: 'exemptions',
    month: 4,
    day: 30,
    title: 'Exemption applications',
    detail: 'The general deadline to apply for a homestead, over-65, or disabled-person exemption is before May 1. Bastrop CAD says homestead applications may be filed January 1 through April 30.',
    href: cadOffice.homesteadHref,
  },
  {
    id: 'notice-other',
    month: 5,
    day: 1,
    title: 'Other appraisal notices',
    detail: 'Notices of appraised value for property other than a single-family residence homestead go out by May 1, or as soon thereafter as practicable.',
    href: comptroller.valuing,
  },
  {
    id: 'protest',
    month: 5,
    day: 15,
    title: 'Protest deadline',
    detail: 'File a protest by May 15 or the 30th day after the notice was delivered, whichever is later. Use the date printed on your notice.',
    href: comptroller.protests,
  },
];
