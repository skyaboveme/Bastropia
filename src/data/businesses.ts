/**
 * Local business landing pages.
 * Add an object here and it is published at /{slug}, for example /BarronHomes.
 * Keep the slug exactly as it should appear in the address.
 * Facts should come from the business's own site. Confirm a phone before publishing it.
 */

import { directoryTowns, type DirectoryTown } from './taxonomy.ts';

export type { DirectoryTown };

export type BusinessImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
  objectPosition?: string;
};

export type Business = {
  slug: string;
  name: string;
  category: string;
  tagline: string;
  summary: string;
  about: string;
  phone?: string;
  phoneHref?: string;
  email?: string;
  place: string;
  hours: string;
  website: string;
  websiteLabel: string;
  bookUrl?: string;
  bookLabel?: string;
  mapsUrl?: string;
  facebook?: string;
  accent: string;
  accent2: string;
  radius: string;
  displayFont: string;
  textFont: string;
  fontHref?: string;
  logo: BusinessImage;
  shareImage: string;
  shareAlt: string;
  hero: BusinessImage;
  portrait?: BusinessImage;
  points: string[];
  servicesTitle?: string;
  services: { title: string; items: string[] }[];
  areasTitle?: string;
  areas: string[];
  areaNote: string;
  galleryTitle?: string;
  gallery: BusinessImage[];
  quotes: { quote: string; name: string }[];
  reviewsUrl: string;
  facts: { label: string; value: string }[];
  stepsTitle?: string;
  steps?: { title: string; text: string }[];
  partner?: { label: string; href: string; note: string };
  schemaType: string;
  sameAs: string[];
  address: {
    locality: string;
    region: string;
    postalCode?: string;
  };
  geo?: { latitude: number; longitude: number };
  openingHours?: { days: string[]; opens: string; closes: string };
};

const lora = 'https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,500;0,700;1,500&display=swap';
const barefootFonts =
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Lato:ital,wght@0,300;0,400;0,700;1,400&display=swap';
const rosaFonts =
  'https://fonts.googleapis.com/css2?family=Domine:wght@500;600;700&family=Inter:wght@400;500;600&display=swap';

export const businesses: Business[] = [
  {
    slug: 'StringPrairieHeatingandAir',
    name: 'String Prairie Heating & Air',
    category: 'Heating and air',
    tagline: 'Family-owned heating and air, based in Rosanky.',
    summary:
      'Residential and commercial heating and air for Bastrop County. Based in Rosanky, open Monday through Friday, 8 am to 5 pm. Call (512) 924-9744.',
    about:
      'Ron M. Hammons grew up in Rosanky, graduated from Smithville High School in 2006, and opened the company in 2014 with his father. The work covers houses and businesses: air conditioning, furnaces and heat pumps, ductwork, thermostats, and indoor air quality. Prices are quoted up front, and financing is available.',
    phone: '(512) 924-9744',
    phoneHref: 'tel:+15129249744',
    place: 'Rosanky, TX 78953',
    hours: 'Monday–Friday, 8:00 am–5:00 pm',
    website: 'https://stringprairieheatingandair.com/',
    websiteLabel: 'stringprairieheatingandair.com',
    bookUrl: 'https://book.housecallpro.com/book/String-Prairie-Heating--Air/df82ded280ce43f4a9ee6ee6d36aef76?v2=true',
    bookLabel: 'Book online',
    mapsUrl: 'https://www.google.com/maps/place/String+Prairie+Heating+%26+Air/@29.8918229,-97.3320232,17z',
    facebook: 'https://www.facebook.com/profile.php?id=100082664987868',
    accent: '#0b3a69',
    accent2: '#6caedf',
    radius: '999px',
    displayFont: 'var(--sans)',
    textFont: 'var(--sans)',
    logo: {
      src: '/images/businesses/string-prairie/logo.svg',
      alt: '',
      width: 425,
      height: 142,
    },
    shareImage: '/images/businesses/string-prairie/og.jpg',
    shareAlt: 'String Prairie Heating & Air logo over a green field, with the phone number 512-924-9744',
    hero: {
      src: '/images/businesses/string-prairie/team-480.webp',
      alt: 'A String Prairie Heating & Air technician beside the company service truck in a pasture',
      width: 480,
      height: 640,
    },
    portrait: {
      src: '/images/businesses/string-prairie/repair.webp',
      alt: 'Ron Hammons servicing an outdoor air conditioner at a house',
      width: 1200,
      height: 1600,
    },
    points: [
      'Family-owned in Rosanky since 2014',
      'Houses and businesses',
      'Price quoted before the work',
      'Financing available',
      'Weekday response, Monday–Friday',
      'License TACLA89153C',
    ],
    services: [
      {
        title: 'Air conditioning',
        items: ['Installation', 'Repair and maintenance', 'System replacement', 'Energy-efficiency upgrades'],
      },
      {
        title: 'Heating',
        items: ['Furnace installation', 'Heat pumps', 'Heating repair', 'Annual maintenance'],
      },
      {
        title: 'The rest of the system',
        items: ['Ductwork', 'Indoor air quality', 'Thermostats', 'Emergency service'],
      },
    ],
    areas: [
      'Bastrop',
      'Rosanky',
      'Smithville',
      'Paige',
      'String Prairie',
      'Red Rock',
      'Cedar Creek',
      'McDade',
      'Circle D-KC Estates',
      'Camp Swift',
      'Wyldwood',
    ],
    areaNote: 'Bastrop County, including Highway 71 and acreage off FM 20.',
    gallery: [
      {
        src: '/images/businesses/string-prairie/van.webp',
        alt: 'White String Prairie Heating & Air service truck parked in a field',
        width: 1200,
        height: 1600,
      },
      {
        src: '/images/businesses/string-prairie/attic.webp',
        alt: 'Technician beside an air handler and ductwork in an attic',
        width: 1200,
        height: 1600,
      },
    ],
    quotes: [
      {
        quote: 'They were prompt, professional, and fixed our AC issue quickly.',
        name: 'John D.',
      },
      {
        quote: 'They installed our new heating system and did an amazing job. Fair pricing and quality work.',
        name: 'Sarah M.',
      },
      {
        quote: 'They explained everything clearly and got our air conditioning working perfectly.',
        name: 'Mike R.',
      },
    ],
    reviewsUrl: 'https://www.google.com/maps/place/String+Prairie+Heating+%26+Air/@29.8918229,-97.3320232,17z',
    facts: [
      { label: 'Phone', value: '(512) 924-9744' },
      { label: 'Hours', value: 'Monday–Friday, 8 am–5 pm' },
      { label: 'Based in', value: 'Rosanky, TX 78953' },
      { label: 'Opened', value: '2014' },
      { label: 'License', value: 'TACLA89153C' },
    ],
    schemaType: 'HVACBusiness',
    sameAs: [
      'https://stringprairieheatingandair.com/',
      'https://www.facebook.com/profile.php?id=100082664987868',
      'https://www.google.com/maps/place/String+Prairie+Heating+%26+Air/@29.8918229,-97.3320232,17z',
      'https://book.housecallpro.com/book/String-Prairie-Heating--Air/df82ded280ce43f4a9ee6ee6d36aef76?v2=true',
    ],
    address: { locality: 'Rosanky', region: 'TX', postalCode: '78953' },
    geo: { latitude: 29.8918229, longitude: -97.3320232 },
    openingHours: {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      opens: '08:00',
      closes: '17:00',
    },
  },
  {
    slug: 'BarronHomes',
    name: 'Barron Homes',
    category: 'Custom home builder',
    tagline: 'Our business is building.',
    summary:
      'Custom home building and design in Bastrop, Lee, and Fayette counties. Family-owned, locally owned, insured, and bonded. Call (737) 530-3298.',
    about:
      'Barron Homes designs and builds custom houses, including the interior and the exterior. The company is family-owned and locally owned, and it is insured and bonded. A quote starts with a text, then a phone call, then a written number. Remodeling is handled by their partner, Custom Pro Remodeling.',
    phone: '(737) 530-3298',
    phoneHref: 'tel:+17375303298',
    email: 'dane@barronhomesinc.com',
    place: 'Bastrop County, Texas',
    hours: 'Monday–Friday, 9:00 am–5:00 pm. Closed Saturday and Sunday.',
    website: 'https://barronhomesinc.com/',
    websiteLabel: 'barronhomesinc.com',
    mapsUrl: 'https://maps.google.com/maps?cid=11021688572023191596',
    facebook: 'https://www.facebook.com/159010817286318',
    accent: '#2041ae',
    accent2: '#e3271e',
    radius: '8px',
    displayFont: '"Lora", Georgia, serif',
    textFont: '"Lora", Georgia, serif',
    fontHref: lora,
    logo: {
      src: '/images/businesses/barron/logo.png',
      alt: '',
      width: 622,
      height: 148,
    },
    shareImage: '/images/businesses/barron/house.jpg',
    shareAlt: 'A light-colored Barron Homes house with a dark shingle roof, set in a field',
    hero: {
      src: '/images/businesses/barron/house.webp',
      alt: 'A single-story custom house with a timber entry, photographed across a field of dry grass',
      width: 1600,
      height: 1066,
    },
    portrait: {
      src: '/images/businesses/barron/hero.webp',
      alt: 'Two men from Barron Homes standing in a grassy field',
      width: 1200,
      height: 1573,
    },
    points: ['Insured', 'Bonded', 'Family owned', 'Locally owned'],
    services: [
      {
        title: 'Custom home building',
        items: ['A house planned around how you live', 'Construction from the design through the finished build'],
      },
      {
        title: 'Custom home design',
        items: ['Plans drawn for the lot and the household', 'Details decided before the build starts'],
      },
      {
        title: 'Interior and exterior design',
        items: ['Rooms, finishes, and how the house sits on the land', 'Curb appeal along with the inside'],
      },
    ],
    areas: ['Bastrop County', 'Lee County', 'Fayette County'],
    areaNote: 'Custom homes in Bastrop, Lee, and Fayette counties.',
    gallery: [
      {
        src: '/images/businesses/barron/build.webp',
        alt: 'Covered porch with a stone fireplace, wood ceiling, and dark metal roof',
        width: 1200,
        height: 800,
      },
      {
        src: '/images/businesses/barron/kitchen.webp',
        alt: 'Kitchen with a marble island, white cabinets, and a stainless range',
        width: 1600,
        height: 1044,
      },
      {
        src: '/images/businesses/barron/pool.webp',
        alt: 'Wood house with a covered outdoor room and a freeform swimming pool',
        width: 1600,
        height: 1069,
      },
    ],
    quotes: [
      {
        quote: 'I had an amazing experience. The service was exceptional, and I always felt valued as a client.',
        name: 'Google review',
      },
      {
        quote: 'Dane and Cameron are attentive, detail oriented, and fair in their work and their pricing.',
        name: 'Google review',
      },
    ],
    reviewsUrl: 'https://barronhomesinc.com/reviews/',
    facts: [
      { label: 'Phone', value: '(737) 530-3298' },
      { label: 'Email', value: 'dane@barronhomesinc.com' },
      { label: 'Hours', value: 'Monday–Friday, 9 am–5 pm' },
      { label: 'Closed', value: 'Saturday and Sunday' },
      { label: 'Based in', value: 'Bastrop County' },
    ],
    steps: [
      { title: 'Send a text', text: 'They write back to find a time to talk.' },
      { title: 'Talk it through', text: 'A phone call covers the house, the lot, and what you want.' },
      { title: 'Get a quote', text: 'The number comes after that conversation.' },
    ],
    partner: {
      label: 'Custom Pro Remodeling',
      href: 'https://customproremodeling.com',
      note: 'Remodeling partner',
    },
    schemaType: 'HomeAndConstructionBusiness',
    sameAs: [
      'https://barronhomesinc.com/',
      'https://www.facebook.com/159010817286318',
      'https://maps.google.com/maps?cid=11021688572023191596',
    ],
    address: { locality: 'Bastrop County', region: 'TX' },
    openingHours: {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      opens: '09:00',
      closes: '17:00',
    },
  },
  {
    slug: 'BarefootFlowerFarms',
    name: 'Barefoot Flower Farms',
    category: 'Flower farm',
    tagline: 'Where nature blooms beautifully.',
    summary:
      'Fresh-cut flowers, plants, and wedding flowers in Rosanky. A market shop on TX-304, and a nursery and event venue on McReynolds Road.',
    about:
      'String Prairie Gardens & Barefoot Flower Farm grows flowers in Rosanky. It started as a small plot and now grows heirloom varieties without synthetic pesticides or fertilizers, using companion planting, compost, and natural pest control. The market shop is at Wagon Wheel Gas N Go. The greenhouse, outdoor nursery, and event home are a short drive down McReynolds Road, marked by blue arrows on the pavement. They take a limited number of weddings each season.',
    place: 'Rosanky, TX 78953',
    hours: 'Ask for current hours and availability.',
    website: 'https://barefootflowerfarms.com/',
    websiteLabel: 'barefootflowerfarms.com',
    bookUrl: 'https://barefootflowerfarms.com/contact',
    bookLabel: 'Send a message',
    mapsUrl: 'https://www.google.com/maps/place/String+Prairie+Gardens+%26+Barefoot+Flower+Farm/@29.921331,-97.358209,15z',
    facebook: 'https://www.facebook.com/profile.php?id=61565878812536',
    accent: '#3e5340',
    accent2: '#e8d5d0',
    radius: '30px',
    displayFont: '"Cormorant Garamond", Georgia, serif',
    textFont: 'Lato, sans-serif',
    fontHref: barefootFonts,
    logo: {
      src: '/images/businesses/barefoot/logo.png',
      alt: '',
      width: 800,
      height: 360,
    },
    shareImage: '/images/businesses/barefoot/og.jpg',
    shareAlt: 'Flower market shop at Barefoot Flower Farms, with a red door, a welcome sign, and potted flowers',
    hero: {
      src: '/images/businesses/barefoot/shop.webp',
      alt: 'Flower market shop with a red door, a wooden welcome sign, and potted flowers out front',
      width: 1200,
      height: 1600,
    },
    portrait: {
      src: '/images/businesses/barefoot/rows.webp',
      alt: 'Rows of potted flowers and seedlings in the outdoor nursery',
      width: 1000,
      height: 1249,
    },
    points: [
      'Grown on the farm in Rosanky',
      'No synthetic pesticides or fertilizers',
      'Market shop at Wagon Wheel on TX-304',
      'Nursery and venue on McReynolds Road',
      'Local delivery within 15 miles',
      'Monthly bouquet subscription',
    ],
    services: [
      {
        title: 'Flower market',
        items: [
          'Fresh-cut flowers',
          'Potted plants and succulents',
          'Seasonal specialties',
          'Roadside shop at Wagon Wheel Gas N Go',
        ],
      },
      {
        title: 'Nursery',
        items: [
          'Annuals, perennials, and native plants',
          'Ornamental shrubs',
          'Outdoor nursery and greenhouse',
          'Houseplants and garden gifts',
        ],
      },
      {
        title: 'Weddings and events',
        items: [
          'Full floral design, starting at $2,500',
          'A la carte flowers, starting at $500',
          'DIY buckets, $85 for 50–60 stems',
          'Event home with a valley view',
        ],
      },
    ],
    areas: ['Rosanky', 'String Prairie'],
    areaNote: 'Two stops in Rosanky. Local delivery runs within 15 miles of the farm, on orders over $50.',
    gallery: [
      {
        src: '/images/businesses/barefoot/bouquet.webp',
        alt: 'Yellow ranunculus bouquet wrapped with a Barefoot Flower Farm card',
        width: 1200,
        height: 1600,
      },
      {
        src: '/images/businesses/barefoot/nursery.webp',
        alt: 'Trays of pink, purple, and orange petunias at the outdoor nursery',
        width: 1600,
        height: 1200,
      },
      {
        src: '/images/businesses/barefoot/wedding.webp',
        alt: 'Garden-style bridal bouquets with roses, baby’s breath, and wildflowers',
        width: 1080,
        height: 1350,
      },
    ],
    quotes: [
      {
        quote: 'Give yourself plenty of time to explore. Anna is a wealth of gardening knowledge.',
        name: 'Happy Visitor',
      },
      {
        quote: "You won't find a kinder, more caring florist than this.",
        name: 'Jill Schaben',
      },
    ],
    reviewsUrl: 'https://barefootflowerfarms.com/',
    facts: [
      { label: 'Market shop', value: '2989 TX-304, Rosanky, at Wagon Wheel Gas N Go' },
      { label: 'Nursery', value: '440 McReynolds Rd, Rosanky' },
      { label: 'Hours', value: 'Ask for current hours' },
      { label: 'Delivery', value: 'Within 15 miles, orders over $50. $10 under $100, free over $100.' },
      { label: 'Growing', value: 'No synthetic pesticides or fertilizers' },
    ],
    stepsTitle: 'How to find them',
    steps: [
      {
        title: 'Start at the market',
        text: 'The flower shop is at Wagon Wheel Gas N Go, 2989 TX-304.',
      },
      {
        title: 'Take McReynolds Road',
        text: 'Turn onto McReynolds and follow the blue arrows painted on the road.',
      },
      {
        title: 'Nursery and venue',
        text: 'About five minutes on, the greenhouse, outdoor nursery, and event home.',
      },
    ],
    partner: {
      label: 'Rock Hill Ranch',
      href: 'https://www.facebook.com/visitrockhillranch',
      note: 'Wedding venue partner',
    },
    schemaType: 'Florist',
    sameAs: [
      'https://barefootflowerfarms.com/',
      'https://www.facebook.com/profile.php?id=61565878812536',
      'https://www.google.com/maps/place/String+Prairie+Gardens+%26+Barefoot+Flower+Farm/@29.921331,-97.358209,15z',
    ],
    address: { locality: 'Rosanky', region: 'TX', postalCode: '78953' },
    geo: { latitude: 29.921331, longitude: -97.358209 },
  },
  {
    slug: 'LostPinesToyota',
    name: 'Lost Pines Toyota',
    category: 'Toyota dealer',
    tagline: 'New and used Toyotas on Highway 71 in Bastrop.',
    summary:
      'A family-owned Toyota dealer at 806 TX-71 in Bastrop. New Toyotas, used vehicles, and a service department. Call (512) 303-1200.',
    about:
      'Lost Pines Toyota opened in 2012. The dealership is family-owned and minority-owned. It sells new Toyotas and used vehicles, and the service department uses factory-trained technicians and genuine parts. The store works with the Bastrop Community Center, the Bastrop Evening Lions Club, and the Bastrop County Hispanic Chamber of Commerce.',
    phone: '(512) 303-1200',
    phoneHref: 'tel:+15123031200',
    place: '806 TX-71, Bastrop, TX 78602',
    hours:
      'Sales Monday–Friday 8:30 am–8 pm, Saturday 8:30 am–7 pm, Sunday closed. Service Monday–Friday 7 am–6 pm, Saturday 8 am–4 pm.',
    website: 'https://www.lostpinestoyota.com/',
    websiteLabel: 'lostpinestoyota.com',
    bookUrl: 'https://www.lostpinestoyota.com/new-vehicles/',
    bookLabel: 'Shop inventory',
    mapsUrl:
      'https://www.google.com/maps/place/Lost+Pines+Toyota/@30.1097023,-97.3578172,16z',
    facebook: 'https://www.facebook.com/lostpinestoyota',
    accent: '#141414',
    accent2: '#eb0a1e',
    radius: '100px',
    displayFont: 'var(--sans)',
    textFont: 'var(--sans)',
    logo: {
      src: '/images/businesses/lost-pines/logo.png',
      alt: '',
      width: 588,
      height: 200,
    },
    shareImage: '/images/businesses/lost-pines/og.jpg',
    shareAlt: 'Showroom at Lost Pines Toyota, with a white Toyota and the dealership sign',
    hero: {
      src: '/images/businesses/lost-pines/showroom.webp',
      alt: 'Lost Pines Toyota showroom, with a white Toyota in front of the dealership sign',
      width: 1600,
      height: 512,
      objectPosition: '75% center',
    },
    points: [
      'Family-owned and minority-owned',
      'Open in Bastrop since 2012',
      'New, used, and certified pre-owned',
      'Sales, service, and parts on Highway 71',
      "Toyota President's Award",
      'Named best car dealership in the Bastrop County Best contest',
    ],
    services: [
      {
        title: 'New Toyotas',
        items: ['Cars, trucks, and SUVs', 'Hybrids and plug-in models', 'Inventory on Highway 71'],
      },
      {
        title: 'Pre-owned',
        items: ['Used vehicles', 'Toyota certified pre-owned', 'Lost Pines certified vehicles'],
      },
      {
        title: 'Service and parts',
        items: ['Factory-trained technicians', 'Genuine Toyota parts', 'Express service and mobile service vans'],
      },
    ],
    areas: ['Bastrop', 'Elgin', 'Austin'],
    areaNote: 'The store is at 806 Highway 71 in Bastrop. The dealership names Bastrop, Austin, and Elgin.',
    gallery: [],
    quotes: [],
    reviewsUrl: 'https://www.google.com/maps/place/Lost+Pines+Toyota/@30.1097023,-97.3578172,16z',
    facts: [
      { label: 'Phone', value: '(512) 303-1200' },
      { label: 'Address', value: '806 TX-71, Bastrop, TX 78602' },
      { label: 'Sales', value: 'Mon–Fri 8:30 am–8 pm, Sat 8:30 am–7 pm, Sun closed' },
      { label: 'Service', value: 'Mon–Fri 7 am–6 pm, Sat 8 am–4 pm' },
      { label: 'Parts', value: 'Mon–Fri 7:30 am–6 pm, Sat 7:30 am–4 pm' },
      { label: 'Rental', value: '(512) 870-9777' },
      { label: 'Opened', value: '2012' },
    ],
    schemaType: 'AutoDealer',
    sameAs: [
      'https://www.lostpinestoyota.com/',
      'https://www.facebook.com/lostpinestoyota',
      'https://www.instagram.com/lostpinestoyota',
      'https://www.google.com/maps/place/Lost+Pines+Toyota/@30.1097023,-97.3578172,16z',
    ],
    address: { locality: 'Bastrop', region: 'TX', postalCode: '78602' },
    geo: { latitude: 30.1097023, longitude: -97.3578172 },
  },
  {
    slug: 'RosaTexLandscaping',
    name: 'RosaTex Landscaping',
    category: 'Landscaping',
    tagline: 'Lawn care and property maintenance, based in Rosanky.',
    summary:
      'Residential and rural lawn care within about 30 miles of Rosanky. Mowing, trees, cleanup, and compost delivery. Call or text (512) 798-2569.',
    about:
      'RosaTex Landscaping is based in Rosanky and describes itself as locally owned and faith-driven. The work covers houses and rural acreage: mowing, trimming, tree work, debris and junk hauling, power washing, gutter cleaning, and bulk mushroom compost. Estimates are free. The price depends on the size and condition of the property.',
    phone: '(512) 798-2569',
    phoneHref: 'tel:+15127982569',
    email: 'info@rosatexlandscaping.com',
    place: 'Rosanky, TX 78953',
    hours: 'Monday–Friday 7 am–6 pm, Saturday 8 am–2 pm, Sunday closed',
    website: 'https://rosatexlandscaping.com/',
    websiteLabel: 'rosatexlandscaping.com',
    bookUrl: 'https://rosatexlandscaping.com/contact/',
    bookLabel: 'Request a quote',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=RosaTex+Landscaping+Rosanky+TX+78953',
    facebook: 'https://www.facebook.com/RosaTexLandscaping',
    accent: '#0d4a28',
    accent2: '#3cba4a',
    radius: '12px',
    displayFont: 'Domine, Georgia, serif',
    textFont: 'Inter, var(--sans)',
    fontHref: rosaFonts,
    logo: {
      src: '/images/businesses/rosa-tex/logo.png',
      alt: '',
      width: 459,
      height: 285,
    },
    shareImage: '/images/businesses/rosa-tex/og.jpg',
    shareAlt: 'A person in a RosaTex Landscaping shirt mowing a striped lawn',
    hero: {
      src: '/images/businesses/rosa-tex/mower.webp',
      alt: 'A person in a RosaTex Landscaping shirt mowing a striped lawn',
      width: 1536,
      height: 1024,
    },
    portrait: {
      src: '/images/businesses/rosa-tex/lawn.webp',
      alt: 'A striped lawn beside a metal-roof house, trees, and a fence',
      width: 640,
      height: 640,
    },
    points: [
      'Locally owned in Rosanky',
      'Houses and rural acreage',
      'Free estimates',
      'Call or text (512) 798-2569',
    ],
    services: [
      {
        title: 'Lawn care',
        items: [
          'Mowing, string trimming, and edging',
          'Debris blowing',
          'Weekly, bi-weekly, or one-time',
          'From $65 a visit',
        ],
      },
      {
        title: 'Trees',
        items: [
          'Trimming, pruning, and removal',
          'Canopy lifting and dead limbs',
          'Yaupon holly clearing',
          'From $199',
        ],
      },
      {
        title: 'Cleanup',
        items: [
          'Storm debris, brush, and yard waste',
          'Junk hauling and property cleanouts',
          'From $249',
        ],
      },
      {
        title: 'Property care',
        items: [
          'Power washing driveways, patios, siding, and fences',
          'Gutter cleaning',
          'From $129',
        ],
      },
      {
        title: 'Mushroom compost',
        items: ['6-yard load for $350', 'Delivered around Rosanky', 'Larger orders may travel farther'],
      },
    ],
    areas: [
      'Rosanky',
      'Bastrop',
      'Smithville',
      'Red Rock',
      'Dale',
      'Lockhart',
      'Luling',
      'Cedar Creek',
      'Paige',
      'McDade',
      'Elgin',
      'Flatonia',
      'Gonzales',
      'Del Valle',
    ],
    areaNote:
      'Based in Rosanky. Houses and rural properties within about 30 miles, in Bastrop, Caldwell, and Fayette counties, and parts of Travis, Hays, and Gonzales counties.',
    gallery: [],
    quotes: [],
    reviewsUrl: 'https://www.facebook.com/RosaTexLandscaping/reviews',
    facts: [
      { label: 'Phone', value: '(512) 798-2569, call or text' },
      { label: 'Email', value: 'info@rosatexlandscaping.com' },
      { label: 'Base', value: 'Rosanky, TX 78953' },
      { label: 'Hours', value: 'Mon–Fri 7 am–6 pm, Sat 8 am–2 pm, Sun closed' },
      { label: 'Lawn care', value: 'From $65 a visit. Price depends on lot size and condition.' },
      { label: 'Compost', value: '$350 for a 6-yard load' },
    ],
    stepsTitle: 'How a quote works',
    steps: [
      {
        title: 'Call or text',
        text: 'Use (512) 798-2569, or send the form on their site. Email works too.',
      },
      {
        title: 'Free estimate',
        text: 'They look at the lot, the terrain, and what needs to be hauled.',
      },
      {
        title: 'Then the work',
        text: 'Mowing can be on a schedule or a one-time cut. Compost is delivered by the load.',
      },
    ],
    schemaType: 'LandscapingBusiness',
    sameAs: [
      'https://rosatexlandscaping.com/',
      'https://www.facebook.com/RosaTexLandscaping',
    ],
    address: { locality: 'Rosanky', region: 'TX', postalCode: '78953' },
  },
  {
    slug: '602Brewing',
    name: '602 Brewing Company',
    category: 'Brewery and restaurant',
    tagline: 'American, Mediterranean, and Lebanese food on Main Street.',
    summary:
      'Restaurant and beer garden at 919 Main Street in Bastrop, in a building from 1890. Call (512) 321-3577. Closed Monday.',
    about:
      '602 Brewing Company serves American, Mediterranean, and Lebanese food at 919 Main Street. The restaurant is in a building from 1890. The menu includes burgers, shrimp and grits, and chicken fried chicken, and the site names a signature 602 Burger. Guests can dine in, order takeout or delivery, book a table, or ask about catering. The page also lists live music and cocktails. Online orders earn points in The 602 on Main Rewards.',
    phone: '(512) 321-3577',
    phoneHref: 'tel:+15123213577',
    email: 'raymond.keyrouz@gmail.com',
    place: '919 Main St, Bastrop, TX 78602',
    hours: 'Tuesday–Wednesday 11:00 am–9:00 pm. Thursday 11:00 am–11:00 pm. Friday–Saturday 11:00 am–12:00 am. Sunday 3:00 pm–9:00 pm. Closed Monday.',
    website: 'https://602brewing.com/',
    websiteLabel: '602brewing.com',
    bookUrl: 'https://602brewing.com/page/reservation',
    bookLabel: 'Book a table',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=919%20Main%20St%2C%20Bastrop%2C%20TX%2078602%2C%20USA&query_place_id=ChIJkXGesUSaRIYRYuTWrq7szQ0',
    accent: '#db594b',
    accent2: '#ffe7c2',
    radius: '8px',
    displayFont: '"Fraunces", Georgia, serif',
    textFont: '"Outfit", "Avenir Next", sans-serif',
    logo: {
      src: '/images/businesses/602/logo-mark.png',
      alt: '602 Brewing Company, restaurant and beer garden, Bastrop, Texas',
      width: 252,
      height: 240,
    },
    shareImage: '/images/businesses/602/history.jpg',
    shareAlt: 'Pink stone building on Main Street signed 602 Brewing Company and Beer Garden',
    hero: {
      src: '/images/businesses/602/history.webp',
      alt: 'Pink stone building on Main Street with signs for 602 Brewing Company and the beer garden',
      width: 768,
      height: 768,
    },
    points: ['Dine in', 'Takeout', 'Delivery', 'Live music'],
    servicesTitle: 'What they offer',
    services: [
      {
        title: 'The menu',
        items: [
          'American, Mediterranean, and Lebanese plates',
          'Burgers, including the 602 Burger',
          'Shrimp and grits, and chicken fried chicken',
        ],
      },
      {
        title: 'Beer garden',
        items: ['Beer on site', 'Cocktails', 'Live music'],
      },
      {
        title: 'Order ahead',
        items: ['Takeout and delivery from the online menu', 'Table reservations', 'Catering for gatherings'],
      },
    ],
    areas: [
      'Bastrop',
      'Bastrop County',
      'Rosanky',
      'Rockne',
      'Wyldwood',
      'Camp Swift',
      'Circle D-KC Estates',
      'Alum Creek',
      'Utley',
      'Upton',
      'Hills Prairie',
      'Clearview',
      'Phelan',
    ],
    areasTitle: 'Nearby',
    areaNote: 'The restaurant lists Bastrop and nearby communities, including Rosanky, Rockne, and Wyldwood.',
    galleryTitle: 'From the kitchen',
    gallery: [
      {
        src: '/images/businesses/602/hero.webp',
        alt: 'Bacon and blue cheese burger with fries and a side salad',
        width: 1920,
        height: 1200,
      },
      {
        src: '/images/businesses/602/shrimp.webp',
        alt: 'Crispy fried shrimp with parsley and a dark dipping sauce',
        width: 960,
        height: 960,
      },
      {
        src: '/images/businesses/602/chicken.webp',
        alt: 'Fried chicken steak in gravy with mashed potatoes',
        width: 960,
        height: 960,
      },
      {
        src: '/images/businesses/602/burger.webp',
        alt: 'Bacon mushroom burger with fries, ketchup, mayonnaise, and gravy',
        width: 960,
        height: 960,
      },
    ],
    quotes: [
      {
        quote: 'All the food we ordered was full of flavor and hot. Their beers are great too. I could not stop drinking their peach Hefeweizen.',
        name: 'Tyan C.',
      },
      {
        quote: '602 Brewing has a friendly staff, good food, interesting beer options and live music. Definitely seems like a fun local spot to hang out.',
        name: 'Sandy M.',
      },
      {
        quote: 'Absolutely loved this place. Felt like home. Affordable beers, great music, fabulous company.',
        name: 'Guest on 602brewing.com',
      },
    ],
    reviewsUrl: 'https://602brewing.com/',
    facts: [
      { label: 'Phone', value: '(512) 321-3577' },
      { label: 'Email', value: 'raymond.keyrouz@gmail.com' },
      { label: 'Address', value: '919 Main St, Bastrop, TX 78602' },
      { label: 'Tuesday–Wednesday', value: '11:00 am–9:00 pm' },
      { label: 'Thursday', value: '11:00 am–11:00 pm' },
      { label: 'Friday–Saturday', value: '11:00 am–12:00 am' },
      { label: 'Sunday', value: '3:00 pm–9:00 pm' },
      { label: 'Monday', value: 'Closed' },
    ],
    stepsTitle: 'Plan a visit',
    steps: [
      { title: 'Order online', text: 'The menu is at 602brewing.com. Takeout and delivery are both offered.' },
      { title: 'Book a table', text: 'Reservations are on the site for a group or a night out.' },
      { title: 'Ask about catering', text: 'Catering is listed for gatherings, with an inquiry form on the site.' },
    ],
    schemaType: 'Brewery',
    sameAs: [
      'https://602brewing.com/',
      'https://www.google.com/maps/search/?api=1&query=919%20Main%20St%2C%20Bastrop%2C%20TX%2078602%2C%20USA&query_place_id=ChIJkXGesUSaRIYRYuTWrq7szQ0',
      'https://apps.apple.com/app/id6807154101',
      'https://play.google.com/store/apps/details?id=com.owner.brewingcompany',
    ],
    address: { locality: 'Bastrop', region: 'TX', postalCode: '78602' },
    geo: { latitude: 30.1099746, longitude: -97.3196492 },
  },
  {
    slug: 'MrBrewCoffee',
    name: 'Mr. Brew Coffee',
    category: 'Coffee / Beverage Shops',
    tagline: 'Drive-thru coffee, matcha, and breakfast tacos on Loop 150.',
    summary:
      'Drive-thru coffee shop at 49 Loop 150 W in Bastrop. Espresso, signature lattes, matcha, cold brew, refreshers, and breakfast. Open daily, 6:00 am to 7:00 pm. Call (512) 412-6081.',
    about:
      'Mr. Brew Coffee is a locally owned Central Texas coffee shop with a Bastrop shop at 49 Loop 150 W and a North Austin shop. The Bastrop page lists drive-thru coffee, matcha, and breakfast tacos, open daily from 6 AM to 7 PM. The menu includes espresso, signature drinks such as Buzzin, Brewfire, and Cup of Gold, cold brew, matcha, refreshers, breakfast items, and pastries. Guests can order ahead for pickup. The shop also lists catering and private gatherings.',
    phone: '(512) 412-6081',
    phoneHref: 'tel:+15124126081',
    place: '49 Loop 150 W, Bastrop, TX 78602',
    hours: 'Daily, 6:00 am–7:00 pm',
    website: 'https://mrbrewcoffee.com/',
    websiteLabel: 'mrbrewcoffee.com',
    bookUrl: 'https://mrbrewcoffee.com/order/mr-brew-coffee-bastrop-49-loop-150-w',
    bookLabel: 'Order ahead',
    mapsUrl:
      'https://www.google.com/maps/dir/?api=1&destination=Mr.%20Brew%20Coffee%2C%2049%20Loop%20150%20W%2C%20Bastrop%2C%20TX%2078602&destination_place_id=ChIJsw7ltBKbRIYRWbsEiq8Oko0',
    accent: '#db4236',
    accent2: '#f4d6d2',
    radius: '999px',
    displayFont: '"Nunito", "Avenir Next", sans-serif',
    textFont: '"PT Sans", "Avenir Next", sans-serif',
    logo: {
      src: '/images/businesses/mr-brew/logo.png',
      alt: 'Mr. Brew Coffee',
      width: 480,
      height: 480,
    },
    shareImage: '/images/businesses/mr-brew/og.jpg',
    shareAlt: 'Mr. Brew Coffee wordmark on a black background',
    hero: {
      src: '/images/businesses/mr-brew/hero.webp',
      alt: 'Three iced drinks from Mr. Brew Coffee, including a cinnamon-topped latte and a green matcha',
      width: 1600,
      height: 1066,
    },
    points: ['Drive-thru', 'Order ahead', 'Breakfast tacos', 'Open daily 6 am–7 pm'],
    servicesTitle: 'Menu highlights',
    services: [
      {
        title: 'Coffee',
        items: ['Espresso, lattes, and drip coffee', 'Cold brew and sweet cream cold brew', 'Signature drinks, including Buzzin, Brewfire, and Cup of Gold'],
      },
      {
        title: 'Matcha, tea, and refreshers',
        items: ['Matcha latte, mango matcha, and strawberry matcha', 'Chai, teas, and tea refreshers', 'Italian sodas, aguas frescas, and refreshers'],
      },
      {
        title: 'Breakfast and sweets',
        items: ['Breakfast tacos and breakfast sandwiches', 'Tamales, pizza bagel, and egg bites', 'Pastries, including tres leches'],
      },
      {
        title: 'Gatherings',
        items: ['Order ahead for pickup', 'Catering for parties and events', 'Private gatherings, by contacting the shop'],
      },
    ],
    areas: ['Bastrop'],
    areasTitle: 'Nearby',
    areaNote: 'The Bastrop shop is at 49 Loop 150 W.',
    galleryTitle: 'From the shop',
    gallery: [
      {
        src: '/images/businesses/mr-brew/cups.webp',
        alt: 'Two Mr. Brew Coffee drinks, one green and one tan, with the shop sticker on each cup',
        width: 675,
        height: 675,
      },
      {
        src: '/images/businesses/mr-brew/cup.webp',
        alt: 'Layered iced drink with green matcha over a pink base, labeled Mr. Brew',
        width: 900,
        height: 1350,
      },
      {
        src: '/images/businesses/mr-brew/caramel.webp',
        alt: 'Iced caramel drink with caramel drizzle on a cafe table',
        width: 720,
        height: 960,
      },
      {
        src: '/images/businesses/mr-brew/matcha.webp',
        alt: 'Iced matcha latte topped with matcha powder',
        width: 720,
        height: 1080,
      },
      {
        src: '/images/businesses/mr-brew/bagel.webp',
        alt: 'Pizza bagel with melted cheese beside pepperoni slices',
        width: 1080,
        height: 720,
      },
      {
        src: '/images/businesses/mr-brew/coldbrew.webp',
        alt: 'Iced cold brew with a thick foam top',
        width: 720,
        height: 960,
      },
    ],
    quotes: [
      {
        quote: 'This was so delicious. I\'m a huge coffee person and this was one of the best for sure. I got the Cup of Gold with cold foam and it was so smooth and the perfect balance of coffee and sweetness.',
        name: 'Macy M., on mrbrewcoffee.com',
      },
      {
        quote: 'Great shop with friendly, helpful staff. Enjoyed the iced Brewfire and the comfortable couches. The little notes on the lids were a nice personal touch and the spray paint mural added a fun vibe. Will definitely be back!',
        name: 'Michelle M., on mrbrewcoffee.com',
      },
      {
        quote: 'Great unique drinks here. The cold brew is so smooth. Every drink I\'ve ever had here has been a winner. I love the positive messages on top of every cup. The crew and I always leave here on a positive note.',
        name: 'Armando F., on mrbrewcoffee.com',
      },
    ],
    reviewsUrl: 'https://mrbrewcoffee.com/',
    facts: [
      { label: 'Phone', value: '(512) 412-6081' },
      { label: 'Address', value: '49 Loop 150 W, Bastrop, TX 78602' },
      { label: 'Hours', value: 'Daily, 6:00 am–7:00 pm' },
      { label: 'Order', value: 'Order ahead for Bastrop pickup' },
    ],
    stepsTitle: 'Plan a visit',
    steps: [
      { title: 'Order ahead', text: 'The Bastrop menu is on mrbrewcoffee.com. Choose the Loop 150 shop and pick up the order.' },
      { title: 'Drive-thru or stop in', text: 'The Bastrop page describes the shop as drive-thru coffee, matcha, and breakfast tacos.' },
      { title: 'Ask about catering', text: 'Catering and private gatherings are listed on the Mr. Brew site. Contact the shop to ask.' },
    ],
    schemaType: 'CafeOrCoffeeShop',
    sameAs: [
      'https://mrbrewcoffee.com/',
      'https://mrbrewcoffee.com/bastrop',
      'https://www.instagram.com/mrbrewtx/',
      'https://www.google.com/maps/search/?api=1&query=Mr.%20Brew%20Coffee&query_place_id=ChIJsw7ltBKbRIYRWbsEiq8Oko0',
    ],
    address: { locality: 'Bastrop', region: 'TX', postalCode: '78602' },
    openingHours: {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      opens: '06:00',
      closes: '19:00',
    },
  },
  {
    slug: 'BastropMobile',
    name: 'Bastrop Mobile',
    category: 'Auto Repairs / Service',
    tagline: 'Mobile repair for Bastrop and surrounding areas, 24/7.',
    summary:
      'Mobile auto repair based at 167 Ponderosa Rd in Bastrop. Roadside service, brakes, maintenance, and equipment repair. Open 24/7. Call (737) 233-9641.',
    about:
      'Bastrop Mobile says it has offered mobile repair since 2009 for Bastrop and surrounding communities. The shop comes to the customer at home, at work, or on the roadside. Listed services include mobile auto repair, farm equipment, heavy equipment, small engines, transmissions, brakes, tune-ups, and maintenance. The site says technicians work on cars, trucks, SUVs, and commercial vehicles. Hours are listed as 24/7, Monday through Sunday.',
    phone: '(737) 233-9641',
    phoneHref: 'tel:+17372339641',
    place: '167 Ponderosa Rd, Bastrop, TX 78602',
    hours: 'Monday–Sunday, 24/7',
    website: 'https://bastropmobile.com/',
    websiteLabel: 'bastropmobile.com',
    bookUrl: 'https://bastropmobile.com/contact-us/',
    bookLabel: 'Contact the shop',
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Bastrop%20Mobile&query_place_id=ChIJw8QTg3SFRIYRoojOTBI9mZk',
    accent: '#69050b',
    accent2: '#f3d6d6',
    radius: '8px',
    displayFont: '"Montserrat", "Avenir Next", sans-serif',
    textFont: '"Poppins", "Avenir Next", sans-serif',
    fontHref: 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&family=Poppins:wght@300;800&display=swap',
    logo: {
      src: '/images/businesses/bastrop-mobile/logo.png',
      alt: 'Bastrop Mobile',
      width: 305,
      height: 91,
    },
    shareImage: '/images/businesses/bastrop-mobile/og.jpg',
    shareAlt: 'Bastrop Mobile wordmark on a white background',
    hero: {
      src: '/images/businesses/bastrop-mobile/hero.webp',
      alt: 'A mechanic in blue coveralls working under the open hood of a vehicle, from a photo published on bastropmobile.com',
      width: 1600,
      height: 602,
    },
    points: ['Mobile repair since 2009', 'Roadside service', 'Open 24/7', 'We come to you'],
    servicesTitle: 'Services',
    services: [
      {
        title: 'Vehicles',
        items: ['Mobile auto repair and service', 'Brakes', 'Automotive tune-ups', 'Automotive maintenance', 'Transmission repair and service'],
      },
      {
        title: 'Equipment',
        items: ['Mobile farm equipment repair and service', 'Heavy equipment repair and service', 'Small engine repair and service'],
      },
      {
        title: 'Roadside',
        items: ['Roadside service', 'On-site diagnosis and repair', 'Service at home, at work, or on the road'],
      },
    ],
    areas: ['Bastrop'],
    areasTitle: 'Service area',
    areaNote: 'The site lists Bastrop and surrounding areas. The published address is 167 Ponderosa Rd, Bastrop, TX 78602.',
    galleryTitle: 'From bastropmobile.com',
    gallery: [
      {
        src: '/images/businesses/bastrop-mobile/engine.webp',
        alt: 'A gloved hand checking engine oil with a dipstick, from a photo published on bastropmobile.com',
        width: 1000,
        height: 500,
      },
      {
        src: '/images/businesses/bastrop-mobile/wrench.webp',
        alt: 'Hands using a ratchet on an engine part, from a photo published on bastropmobile.com',
        width: 1000,
        height: 500,
      },
      {
        src: '/images/businesses/bastrop-mobile/brakes.webp',
        alt: 'A brake rotor and caliper on a raised vehicle, from a photo published on bastropmobile.com',
        width: 1000,
        height: 500,
      },
      {
        src: '/images/businesses/bastrop-mobile/roadside.webp',
        alt: 'A roadside stop with a service truck, traffic cones, and responders, from a photo published on bastropmobile.com',
        width: 500,
        height: 331,
      },
    ],
    quotes: [
      {
        quote: 'These guys know what they\'re doing. Quick response, fast turnaround. Thank you Alvin and Corey.',
        name: 'Laura Witt, on bastropmobile.com',
      },
      {
        quote: 'Highly recommend this service. I had a brake problem as I was traveling through Bastrop and had to stop on a Sunday evening. They came out immediately that night, diagnosed the problem, and got me back on my way. Excellent service, professional, courteous, and good price.',
        name: 'Luis Fabrega, on bastropmobile.com',
      },
      {
        quote: 'Cory showed up promptly and was very professional. He got it done. I would definitely recommend to all my family and friends.',
        name: 'Troy Wehr, on bastropmobile.com',
      },
    ],
    reviewsUrl: 'https://bastropmobile.com/reviews/',
    facts: [
      { label: 'Phone', value: '(737) 233-9641' },
      { label: 'Address', value: '167 Ponderosa Rd, Bastrop, TX 78602' },
      { label: 'Hours', value: 'Monday–Sunday, 24/7' },
      { label: 'Since', value: '2009' },
    ],
    stepsTitle: 'Call for service',
    steps: [
      { title: 'Call', text: 'The site asks customers to call (737) 233-9641 to schedule or request roadside help.' },
      { title: 'They come to you', text: 'Bastrop Mobile describes on-site repair at home, at work, or on the roadside.' },
      { title: 'Say what needs work', text: 'Listed work includes auto repair, brakes, maintenance, transmissions, and equipment repair.' },
    ],
    schemaType: 'AutoRepair',
    sameAs: [
      'https://bastropmobile.com/',
      'https://bastropmobile.com/our-services/',
      'https://bastropmobile.com/contact-us/',
      'https://www.google.com/maps/search/?api=1&query=Bastrop%20Mobile&query_place_id=ChIJw8QTg3SFRIYRoojOTBI9mZk',
    ],
    address: { locality: 'Bastrop', region: 'TX', postalCode: '78602' },
    geo: { latitude: 30.0663943, longitude: -97.2323117 },
    openingHours: {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      opens: '00:00',
      closes: '23:59',
    },
  },
];

export function businessBySlug(slug: string) {
  return businesses.find((business) => business.slug === slug);
}

/** Towns used for directory filters. Prefer service areas; fall back to locality. */
export function businessCategories() {
  return [...new Set(businesses.map((business) => business.category))].sort((a, b) => a.localeCompare(b));
}

export function businessTowns(): DirectoryTown[] {
  const found = new Set<DirectoryTown>();
  for (const business of businesses) {
    for (const town of directoryTowns) {
      if (businessServesTown(business, town)) found.add(town);
    }
  }
  return directoryTowns.filter((town) => found.has(town));
}

export function businessServesTown(business: Business, town: string) {
  const needle = town.toLowerCase();
  if (business.address.locality.toLowerCase() === needle) return true;
  if (business.place.toLowerCase().includes(needle)) return true;
  return business.areas.some((area) => {
    const value = area.toLowerCase();
    if (value === needle) return true;
    if (value.includes(`${needle} county`)) return true;
    return value === `${needle} county`;
  });
}

export function filterBusinesses(query: { category?: string | null; town?: string | null }) {
  return businesses.filter((business) => {
    if (query.category && business.category !== query.category) return false;
    if (query.town && !businessServesTown(business, query.town)) return false;
    return true;
  });
}

export function businessesByCategory(list = businesses) {
  const groups = new Map<string, Business[]>();
  for (const business of list) {
    const bucket = groups.get(business.category) ?? [];
    bucket.push(business);
    groups.set(business.category, bucket);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

export function businessesByTown(list = businesses) {
  return businessTowns()
    .map((town) => ({
      town,
      businesses: list.filter((business) => businessServesTown(business, town)),
    }))
    .filter((group) => group.businesses.length > 0);
}
