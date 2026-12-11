import { images } from "./images";
import type { Category, CategorySlug } from "./types";

export const categories: Category[] = [
  {
    slug: "yachts",
    index: "01",
    name: "Private Yachts",
    shortName: "Yachts",
    time: "15:00",
    meta: "Barcelona coast · 2–8 hours",
    description:
      "A private charter with crew, open decks and a flexible route along the coast—entirely at your pace.",
    priceLabel: "Price",
    priceValue: "On request",
    image: images.yacht,
    featured: "the-aurelia",
    chapter: {
      headline: ["Your own", "horizon."],
      copy: "Cast off on a private charter with space to slow down, swim and see the coastline on your terms.",
      cta: "Plan a private charter",
    },
    hero: {
      eyebrow: "The collection · 01 — Private yachts",
      headline: ["Your own", "horizon."],
      intro:
        "Crewed charters from the Barcelona marinas. Choose the vessel, the hours and the route—we arrange the rest and the operator prices it for your party.",
    },
  },
  {
    slug: "sunset",
    index: "02",
    name: "Sunset Cruises",
    shortName: "Sunset",
    time: "18:30",
    meta: "Port Vell · 2 hours",
    description: "A two-hour sail timed to the last light, with an open deck and a chilled welcome drink.",
    priceLabel: "From",
    priceValue: "$65",
    priceSuffix: "/ guest",
    image: images.sunset,
    featured: "golden-hour-cruise",
    chapter: {
      headline: ["Catch the city", "turning gold."],
      copy: "A two-hour sail timed to the last light, with an open deck, a chilled welcome drink and nowhere else to be.",
      cta: "Find a sunset cruise",
    },
    hero: {
      eyebrow: "The collection · 02 — Sunset cruises",
      headline: ["Catch the city", "turning gold."],
      intro: "Shared and intimate sails timed to the last light over the Mediterranean. Pick a departure, settle onto the deck.",
    },
  },
  {
    slug: "dinner",
    index: "03",
    name: "Dinner Cruises",
    shortName: "Dinner",
    time: "20:00",
    meta: "Barcelona marina · 3 hours",
    description: "Seasonal plates, a thoughtfully set table and a city that changes with every course.",
    priceLabel: "From",
    priceValue: "$95",
    priceSuffix: "/ guest",
    image: images.dinner,
    featured: "skyline-dinner-cruise",
    chapter: {
      headline: ["The skyline,", "served with dinner."],
      copy: "Seasonal plates, a thoughtfully set table and a city that changes with every course. Choose your menu and settle in.",
      cta: "Plan a dinner cruise",
    },
    hero: {
      eyebrow: "The collection · 03 — Dinner cruises",
      headline: ["The skyline,", "served with dinner."],
      intro: "Multi-course menus on the water, with seating packages for couples, families and celebrations.",
    },
  },
  {
    slug: "casinos",
    index: "04",
    name: "Casino Nights",
    shortName: "Casinos",
    time: "23:00",
    meta: "Port Olímpic · Evening entry",
    description: "Hosted entry, a welcome drink and your choice of gaming pass arranged before arrival.",
    priceLabel: "From",
    priceValue: "$40",
    priceSuffix: "/ guest",
    image: images.casino,
    featured: "casino-night",
    chapter: {
      headline: ["When the lights", "come on."],
      copy: "Trade open water for an intimate gaming room. Your visit, pass and preferred table—all arranged before arrival.",
      cta: "Plan a casino night",
    },
    hero: {
      eyebrow: "The collection · 04 — Casino nights",
      headline: ["When the lights", "come on."],
      intro: "Hosted evening entry to the waterfront gaming rooms, with your pass tier arranged before you arrive.",
    },
  },
];

export function getCategory(slug: string): Category | undefined {
  return categories.find((category) => category.slug === slug);
}

export function isCategorySlug(slug: string): slug is CategorySlug {
  return categories.some((category) => category.slug === slug);
}
