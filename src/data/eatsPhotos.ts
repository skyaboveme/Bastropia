/** Photos and logos for /eats cards.
 * Each file came from that business’s own site, except the Southside Market exterior,
 * which is a credited Wikimedia Commons photo.
 */

export type EatsPhoto = {
  src: string;
  alt: string;
  kind: 'photo' | 'logo';
  credit?: string;
};

export const eatsPhotos: Record<string, EatsPhoto> = {
  "bastrop cafe": {
    src: "/images/eats/bastrop-cafe.webp",
    alt: "Bastrop Cafe",
    kind: "photo",
  },
  "bastrop beer company": {
    src: "/images/eats/bastrop-beer-company.webp",
    alt: "",
    kind: "logo",
  },
  "first watch": {
    src: "/images/eats/first-watch.webp",
    alt: "First Watch",
    kind: "photo",
  },
  "chestnut grove food truck court": {
    src: "/images/eats/chestnut-grove-food-truck-court.webp",
    alt: "Chestnut Grove Food Truck Court",
    kind: "photo",
  },
  "gracie s": {
    src: "/images/eats/gracie-s.webp",
    alt: "Gracie's",
    kind: "photo",
  },
  "jeremiahs italian ice bastrop": {
    src: "/images/eats/jeremiahs-italian-ice-bastrop.webp",
    alt: "",
    kind: "logo",
  },
  "chick fil a": {
    src: "/images/eats/chick-fil-a.webp",
    alt: "Chick-Fil-A",
    kind: "photo",
  },
  "maxine s cafe and bakery": {
    src: "/images/eats/maxine-s-cafe-and-bakery.webp",
    alt: "Maxine's Cafe & Bakery",
    kind: "photo",
  },
  "lily grace catering and event services": {
    src: "/images/eats/lily-grace-catering-and-event-services.webp",
    alt: "Lily Grace Catering & Event Services",
    kind: "photo",
  },
  "espadas de brazil": {
    src: "/images/eats/espadas-de-brazil.webp",
    alt: "Espadas de Brazil",
    kind: "photo",
  },
  "old town restaurant and bar": {
    src: "/images/eats/old-town-restaurant-and-bar.webp",
    alt: "Old Town Restaurant & Bar",
    kind: "photo",
  },
  "piney creek chop house": {
    src: "/images/eats/piney-creek-chop-house.webp",
    alt: "Piney Creek Chop House",
    kind: "photo",
  },
  "primebite": {
    src: "/images/eats/primebite.webp",
    alt: "",
    kind: "logo",
  },
  "plutos wine bar": {
    src: "/images/eats/plutos-wine-bar.webp",
    alt: "",
    kind: "logo",
  },
  "nisha s indian cuisine": {
    src: "/images/eats/nisha-s-indian-cuisine.webp",
    alt: "Nisha\u2019s Indian Cuisine",
    kind: "photo",
  },
  "roadhouse bastrop": {
    src: "/images/eats/roadhouse-bastrop.webp",
    alt: "Roadhouse-Bastrop",
    kind: "photo",
  },
  "sage well cafe": {
    src: "/images/eats/sage-well-cafe.webp",
    alt: "",
    kind: "logo",
  },
  "roadhouse paige": {
    src: "/images/eats/roadhouse-paige.webp",
    alt: "Roadhouse-Paige",
    kind: "photo",
  },
  "storehouse market eatery": {
    src: "/images/eats/storehouse-market-eatery.webp",
    alt: "",
    kind: "logo",
  },
  "whataburger": {
    src: "/images/eats/whataburger.webp",
    alt: "",
    kind: "logo",
  },
  "the farmhouse kitchen": {
    src: "/images/eats/the-farmhouse-kitchen.webp",
    alt: "",
    kind: "logo",
  },
  "twin liquors 18": {
    src: "/images/eats/twin-liquors-18.webp",
    alt: "",
    kind: "logo",
  },
  "southside market and barbeque bastrop": {
    src: "/images/eats/southside-market-elgin.webp",
    alt: "Southside Market and Barbeque in Elgin",
    kind: "photo",
    credit: "Southside Market, Elgin. Photo by WhisperToMe, Wikimedia Commons, CC BY-SA 2.0.",
  },
};
