import { burnBan } from './burnBan';
import { countyOfficials, taxDates } from './newResident';
import { districtLinks } from './schoolWeek';
import { emergencyLine, serviceGroups } from './services';
import { countySeat } from './site';
import { townPages } from './towns';

/** Vintage 2024 county and place totals, read from the Census Bureau estimate files on Nov. 28, 2026. */
export const censusVintage = {
  asOf: 'July 1, 2024',
  county: 114931,
  bastropCity: 12720,
  smithvilleCity: 4335,
  elginCity: 12438,
  elginInCounty: 10652,
  balanceOfCounty: 87224,
  aboutUrl: 'https://www.census.gov/programs-surveys/popest.html',
  countyFile: 'https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/counties/totals/co-est2024-alldata.csv',
  placeFile: 'https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/cities/totals/sub-est2024_48.csv',
};

export type FactSource = { title: string; url: string };

export type FactSection = {
  id: string;
  question: string;
  paragraphs: string[];
  sources: FactSource[];
};

function people(value: number) {
  return value.toLocaleString('en-US');
}

function emergencyAnswer() {
  const group = serviceGroups.find((item) => item.id === 'emergency');
  const lines = (group?.items ?? [])
    .filter((item) => item.phone)
    .map((item) => `${item.name}: ${item.phone}`);
  return `${emergencyLine.label} is ${emergencyLine.phone}. ${lines.join('. ')}.`;
}

/** Answer sections. Every number is either already on this site or copied from the linked official file. */
export function countyFactSections(): FactSection[] {
  const census = censusVintage;
  const judge = countyOfficials.judge;
  const elect = countyOfficials.judgeElect;
  const commissioners = countyOfficials.commissioners
    .map((person) => `${person.name}, precinct ${person.precinct}, ${person.phone}`)
    .join('; ');
  const districts = districtLinks.map((district) => `${district.name}, ${district.phone}`).join('; ');
  const towns = townPages.map((town) => town.name).join(', ');
  const burn = burnBan.inEffect
    ? `A burn ban is listed. ${burnBan.summary}`
    : `${burnBan.headline}. ${burnBan.summary}`;

  return [
    {
      id: 'population',
      question: 'What is the population of Bastrop County?',
      paragraphs: [
        `The U.S. Census Bureau’s Vintage 2024 population estimates, for ${census.asOf}, put Bastrop County at ${people(census.county)} people. Bastrop city is ${people(census.bastropCity)}. Smithville city is ${people(census.smithvilleCity)}. Elgin city is ${people(census.elginCity)} as a Census place, and ${people(census.elginInCounty)} of those residents are counted inside Bastrop County. The balance of the county, outside those city counts, is ${people(census.balanceOfCounty)}.`,
      ],
      sources: [
        { title: 'Census Bureau population estimates', url: census.aboutUrl },
        { title: 'Vintage 2024 county estimates file', url: census.countyFile },
        { title: 'Vintage 2024 Texas place estimates file', url: census.placeFile },
      ],
    },
    {
      id: 'towns',
      question: 'Which towns are in Bastrop County?',
      paragraphs: [
        `Bastrop, Elgin, and Smithville each have a city government. Bastrop is the county seat. Paige is unincorporated. Cedar Creek and McDade are communities in the county. This site also keeps town pages for ${towns}. A town name is not a school-district line or a utility boundary.`,
      ],
      sources: [
        { title: 'Bastrop County', url: 'https://www.bastropcounty.gov/' },
        { title: 'Handbook of Texas: Paige, TX', url: 'https://www.tshaonline.org/handbook/entries/paige-tx' },
        { title: 'Moving to Bastrop County', url: '/guides/moving-to-bastrop-county' },
      ],
    },
    {
      id: 'county-seat',
      question: 'What is the county seat of Bastrop County?',
      paragraphs: [
        `The county seat is ${countySeat.name}. Commissioners Court meets in the courtroom on the second floor of the courthouse annex at ${countySeat.address}. The main county phone on the county site is (512) 581-7100.`,
      ],
      sources: [
        { title: 'Bastrop County Commissioners Court', url: 'https://www.bastropcounty.gov/page/co.com_court' },
        { title: 'Bastrop County', url: 'https://www.bastropcounty.gov/' },
      ],
    },
    {
      id: 'schools',
      question: 'Which school districts serve Bastrop County?',
      paragraphs: [
        `Four public school districts have homepages this site watches: ${districts}. Bastrop ISD’s about page says the district serves more than 13,000 students in Bastrop, Cedar Creek, Red Rock, Rockne, and Paige, across 433 square miles. Elgin ISD’s area crosses county lines. Confirm an address on the district map. The Texas Education Agency publishes the state directory of school districts.`,
      ],
      sources: [
        { title: 'Texas Education Agency: Texas schools', url: 'https://tea.texas.gov/texas-schools' },
        { title: 'Bastrop ISD about page', url: 'https://www.bisdtx.org/about-bisd' },
        { title: 'Elgin ISD', url: 'https://www.elginisd.net/' },
        { title: 'Smithville ISD', url: 'https://www.smithvilleisd.org/' },
        { title: 'McDade ISD', url: 'https://www.mcdadeisd.com/' },
      ],
    },
    {
      id: 'government',
      question: 'Who runs Bastrop County government?',
      paragraphs: [
        `${judge.role} ${judge.name} is the sitting judge, ${judge.phone}. ${judge.detail} ${elect.name} is ${elect.role.toLowerCase()}. ${elect.detail} The commissioners are ${commissioners}. Commissioners Court is the county judge plus those four precincts.`,
      ],
      sources: [
        { title: 'County Judge', url: judge.href },
        { title: 'Commissioners Court', url: 'https://www.bastropcounty.gov/page/co.com_court' },
        ...countyOfficials.commissioners.map((person) => ({ title: `Precinct ${person.precinct}`, url: person.href })),
      ],
    },
    {
      id: 'burn-ban',
      question: 'Is there a burn ban, and where are burn permits?',
      paragraphs: [
        burn,
        'This site does not publish a separate burn-permit application. Read the county outdoor burning page the day you plan to burn. A day with no ban is not a permit.',
      ],
      sources: [
        { title: burnBan.sourceLabel, url: burnBan.sourceUrl },
        { title: 'Texas A&M Forest Service burn-ban map', url: burnBan.forestUrl },
        { title: 'Bastropia burn ban', url: '/burn-ban' },
      ],
    },
    {
      id: 'property-tax',
      question: 'Where do I pay Bastrop County property tax?',
      paragraphs: [
        `${taxDates.intro} ${taxDates.taxOffice.name} is at ${taxDates.taxOffice.address}, ${taxDates.taxOffice.phone}. ${taxDates.appraisal.name} sets value and takes exemption applications, ${taxDates.appraisal.phone}. Taxes for the prior year are due January 31. Unpaid taxes become delinquent February 1. Homestead and other exemption applications for the current tax year are due April 30 at the appraisal district.`,
      ],
      sources: [
        { title: 'Tax Assessor-Collector office locations', url: taxDates.taxOffice.href },
        { title: 'Bastrop Central Appraisal District', url: taxDates.appraisal.href },
        { title: 'Texas Comptroller: paying your property taxes', url: 'https://comptroller.texas.gov/taxes/property-tax/pay/' },
      ],
    },
    {
      id: 'emergency',
      question: 'What are the emergency numbers in Bastrop County?',
      paragraphs: [
        emergencyAnswer(),
        'Call 911 if you need help now. The other numbers are offices, not a substitute for 911.',
      ],
      sources: [
        { title: 'Bastrop County Office of Emergency Management', url: 'https://www.bastropcounty.gov/page/em.home' },
        { title: 'Bastrop County Sheriff’s Office', url: 'https://www.bastropcounty.gov/page/lec.sheriff' },
        { title: 'Phone numbers on Bastropia', url: '/phone-numbers' },
      ],
    },
  ];
}

export function factAnswer(section: FactSection) {
  return section.paragraphs.join(' ');
}
