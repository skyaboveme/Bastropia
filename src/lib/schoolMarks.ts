export type SchoolMark = {
  id: string;
  school: string;
  mascot: string;
  src: string;
  primary: string;
  secondary: string;
};

/** Local school badges. Colors follow each program: Bastrop maroon, Cedar Creek navy, Elgin purple, Smithville orange, McDade red. */
export const schoolMarks: SchoolMark[] = [
  {
    id: 'bastrop',
    school: 'Bastrop',
    mascot: 'Bears',
    src: '/images/schools/bastrop.svg',
    primary: '#8F0018',
    secondary: '#FFFFFF',
  },
  {
    id: 'cedar-creek',
    school: 'Cedar Creek',
    mascot: 'Eagles',
    src: '/images/schools/cedar-creek.svg',
    primary: '#022C66',
    secondary: '#E8C547',
  },
  {
    id: 'elgin',
    school: 'Elgin',
    mascot: 'Wildcats',
    src: '/images/schools/elgin.svg',
    primary: '#754ACC',
    secondary: '#F0C14A',
  },
  {
    id: 'smithville',
    school: 'Smithville',
    mascot: 'Tigers',
    src: '/images/schools/smithville.svg',
    primary: '#CC4E10',
    secondary: '#1A120C',
  },
  {
    id: 'mcdade',
    school: 'McDade',
    mascot: 'Bulldogs',
    src: '/images/schools/mcdade.svg',
    primary: '#B11226',
    secondary: '#1A1A1A',
  },
];

const byId = new Map(schoolMarks.map((mark) => [mark.id, mark]));
const bySchool = new Map(schoolMarks.map((mark) => [mark.school.toLowerCase(), mark]));

export function schoolMarkFor(idOrSchool: string | undefined | null): SchoolMark | undefined {
  const key = (idOrSchool || '').trim();
  if (!key) return undefined;
  return byId.get(key) || bySchool.get(key.toLowerCase());
}
