export const landmarkEras = [
  'Before the park',
  'CCC years',
  'The park years',
  'Fire and recovery',
  'This season',
] as const;

export type LandmarkEra = (typeof landmarkEras)[number];

export type LandmarkEvent = {
  id: string;
  date: string;
  sortKey: string;
  era: LandmarkEra;
  title: string;
  text: string;
  source: string;
  photo: string | null;
  photoCredit?: string;
  /** Last calendar day in America/Chicago, inclusive. Used for the This season "Past" label. */
  ends?: string;
};

export type LandmarkTimelineData = {
  title: string;
  caption: string;
  photosBase: string;
  eras: readonly LandmarkEra[];
  events: LandmarkEvent[];
};

export function chicagoDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(now);
}

/** True the day after `ends` in America/Chicago. */
export function landmarkIsPast(ends: string | undefined, now = new Date()) {
  if (!ends) return false;
  return chicagoDate(now) > ends;
}

export const bastropStateParkTimeline: LandmarkTimelineData = {
  title: 'Bastrop State Park through the years',
  caption:
    'Dates from TPWD, the National Park Service landmark nomination and the Texas Historical Commission marker; checked Dec. 12, 2026.',
  photosBase: '/images/news/bastrop-state-park-lost-pines-ccc-landmark-cabins-refectory-dec-12-2026/',
  eras: landmarkEras,
  events: [
    {
      id: 'e1832',
      date: '1832',
      sortKey: '1832',
      era: 'Before the park',
      title: 'Mina, later Bastrop, is founded',
      text: 'The town that became Bastrop was founded in 1832, and the pines around it later supplied lumber for building in Austin and San Antonio.',
      source: 'TPWD history page',
      photo: null,
    },
    {
      id: 'e1913',
      date: '1913',
      sortKey: '1913',
      era: 'Before the park',
      title: 'A lake on Copperas Creek',
      text: 'A lake and earthen dam on Copperas Creek date to 1913. CCC crews later cleared around it and built a new dam that enlarged it.',
      source: 'Halff (TPWD dam engineer) project page; NPS National Historic Landmark nomination',
      photo: null,
    },
    {
      id: 'e1933a',
      date: 'March 1933',
      sortKey: '1933-03',
      era: 'CCC years',
      title: 'The CCC is created',
      text: 'President Roosevelt and Congress set up the Civilian Conservation Corps, a New Deal program that put unemployed young men to work on public projects.',
      source: 'Texas Historical Commission marker (1991)',
      photo: null,
    },
    {
      id: 'e1933b',
      date: 'November 1933',
      sortKey: '1933-11',
      era: 'CCC years',
      title: 'Company 1805 arrives',
      text: 'About 200 CCC recruits arrive in Bastrop and begin building the park with architect Arthur Fehr and local skilled workers.',
      source: 'Texas Historical Commission marker (1991)',
      photo: 'refectory-1934-elevation-drawing.jpg',
      photoCredit:
        'Refectory elevation drawing, Jan. 2, 1934. Texas State Archives via Wikimedia Commons (no known copyright restrictions).',
    },
    {
      id: 'e1934',
      date: '1934',
      sortKey: '1934',
      era: 'CCC years',
      title: 'Gatehouse finished',
      text: 'The sandstone gatehouse at the park entrance is one of the first structures completed.',
      source: 'NPS National Historic Landmark nomination',
      photo: 'park-entry-gatehouse-habs.jpg',
      photoCredit: 'Historic American Buildings Survey photo, Library of Congress (public domain).',
    },
    {
      id: 'e1934b',
      date: 'November 1934',
      sortKey: '1934-11',
      era: 'CCC years',
      title: 'Company 1811 arrives',
      text: 'A second CCC company joins the work, helping with reforestation and the development of nearby Buescher State Park.',
      source: 'Texas Historical Commission marker (1991)',
      photo: null,
    },
    {
      id: 'e1935',
      date: '1935',
      sortKey: '1935-06',
      era: 'CCC years',
      title: 'Refectory and first cabins done',
      text: "By spring 1935 the refectory is complete; the first stone tourist cabins are finished by that summer and the next group by year's end.",
      source: 'NPS National Historic Landmark nomination',
      photo: 'refectory-north-fireplace-habs.jpg',
      photoCredit: 'Refectory interior, Historic American Buildings Survey, Library of Congress (public domain).',
    },
    {
      id: 'e1936',
      date: '1936',
      sortKey: '1936',
      era: 'CCC years',
      title: 'Pool and golf course open',
      text: 'The Works Progress Administration-funded swimming pool and nine-hole golf course were planned to open in 1936; the golf course was in use that year.',
      source: 'NPS National Historic Landmark nomination',
      photo: 'pool-2024.jpg',
      photoCredit: 'Photo by Larry D. Moore via Wikimedia Commons (CC BY 4.0).',
    },
    {
      id: 'e1937',
      date: '1937',
      sortKey: '1937',
      era: 'The park years',
      title: 'The park opens',
      text: 'TPWD says the park opened in 1937. (The Handbook of Texas dates its establishment to 1938.)',
      source: 'TPWD history page; Handbook of Texas',
      photo: null,
    },
    {
      id: 'e1939',
      date: '1939',
      sortKey: '1939',
      era: 'CCC years',
      title: 'CCC work ends',
      text: 'CCC work at Bastrop ends with the park substantially complete.',
      source: 'Texas Historical Commission marker (1991)',
      photo: null,
    },
    {
      id: 'e1997',
      date: '1997',
      sortKey: '1997',
      era: 'The park years',
      title: 'National Historic Landmark',
      text: 'Bastrop State Park is named a National Historic Landmark, one of only seven CCC-built parks in the nation with that status.',
      source: 'TPWD; National Park Service',
      photo: 'nhl-plaque-2024.jpg',
      photoCredit: 'Photo by Larry D. Moore via Wikimedia Commons (CC BY 4.0).',
    },
    {
      id: 'e2011',
      date: 'Sept. 4, 2011',
      sortKey: '2011-09-04',
      era: 'Fire and recovery',
      title: 'Bastrop County Complex fire',
      text: 'Fire touches 96% of the 6,565-acre park; firefighters save the CCC structures.',
      source: 'TPWD, Life After Wildfire',
      photo: 'shelter-after-2011-fire.jpg',
      photoCredit: 'Photo by gillfoto via Wikimedia Commons (CC BY-SA 4.0).',
    },
    {
      id: 'e2015',
      date: 'May 25, 2015',
      sortKey: '2015-05-25',
      era: 'Fire and recovery',
      title: 'Lake dam fails',
      text: 'Heavy rain breaches the earthen dam and the park lake drains.',
      source: 'TPW Commission transcript, Aug. 23, 2023; Commons photo descriptions',
      photo: null,
    },
    {
      id: 'e2022',
      date: 'Jan. 18, 2022',
      sortKey: '2022-01-18',
      era: 'Fire and recovery',
      title: 'Rolling Pines Fire',
      text: 'A prescribed burn escapes and becomes the Rolling Pines Fire, which burned 812 acres before it was contained Jan. 24, 2022.',
      source: 'TPWD (Bastropia, Dec. 7, 2026)',
      photo: null,
    },
    {
      id: 'e2023',
      date: 'May 2023',
      sortKey: '2023-05',
      era: 'Fire and recovery',
      title: 'New dam finished',
      text: 'A replacement dam costing about $10 million is completed, restoring the lake to about 12 acres.',
      source: 'TPW Commission transcript, Aug. 23, 2023',
      photo: 'lake-refilling-2024.jpg',
      photoCredit: 'Photo by Larry D. Moore via Wikimedia Commons (CC BY 4.0).',
    },
    {
      id: 'e2026a',
      date: 'Dec. 1, 2026',
      sortKey: '2026-12-01',
      era: 'This season',
      title: 'Prescribed burns return',
      text: "The park's first prescribed burn in nearly five years, on prairie-restoration areas near the entrance.",
      source: 'TPWD; Bastropia, Dec. 7, 2026',
      photo: null,
      ends: '2026-12-01',
    },
    {
      id: 'e2026b',
      date: 'Now through Jan. 10, 2027',
      sortKey: '2026-11-21',
      era: 'This season',
      title: 'Fa La La ornament scavenger hunt',
      text: 'A self-guided hunt for hidden ornaments with clues, starting near park headquarters. Free after park entry.',
      source: 'TPWD events',
      photo: null,
      ends: '2027-01-10',
    },
    {
      id: 'e2026c',
      date: 'Sat., Dec. 19, 2026',
      sortKey: '2026-12-19',
      era: 'This season',
      title: 'Happy Holly-Days in the refectory',
      text: '10 a.m.-noon: holiday crafts and a look at how the CCC celebrated Christmas away from home. Free after park entry.',
      source: 'TPWD events',
      photo: 'refectory-back-2024.jpg',
      photoCredit: 'Photo by Larry D. Moore via Wikimedia Commons (CC BY 4.0).',
      ends: '2026-12-19',
    },
    {
      id: 'e2027',
      date: 'Fri., Jan. 1, 2027',
      sortKey: '2027-01-01',
      era: 'This season',
      title: 'First Day Hikes',
      text: 'Self-guided First Day Hike from 8:30 a.m.; ranger-led 4.5-mile loop at 1 p.m.',
      source: 'TPWD events',
      photo: null,
      ends: '2027-01-01',
    },
  ],
};
