import { images } from "./images";
import type { CategorySlug, Experience } from "./types";

/**
 * SAMPLE LISTINGS — placeholder content until the operator supplies approved
 * listings, schedules, prices/units, policies and photographs (PRD §7).
 * Shape matches the Phase 1 Payload `experiences` collection.
 */

const standardPolicies = [
  "Departures may be rescheduled for weather; you choose a new date or a full refund.",
  "Please arrive 20 minutes before the listed time.",
];

export const experiences: Experience[] = [
  // ───────────────────────────── Yachts (quote) ─────────────────────────────
  {
    slug: "the-aurelia",
    category: "yachts",
    title: "The Aurelia",
    tripType: "Private Yachts",
    index: "01",
    shortName: "Yachts",
    time: "15:00",
    meta: "Barcelona coast · 2–8 hours",
    description:
      "A private charter with crew, open decks and a flexible route along the coast—entirely at your pace.",
    chapter: {
      headline: ["Your own", "horizon."],
      copy: "Cast off on a private charter with space to slow down, swim and see the coastline on your terms.",
      cta: "Plan a private charter",
    },
    location: "Port Vell Marina, Barcelona",
    duration: "2–8 hours",
    highlight: "Private charter with skipper and host",
    price: { from: null, unit: "quote", currency: "USD" },
    bookingMode: "quote",
    image: images.yacht,
    gallery: [
      images.yacht,
      { ...images.sunset, alt: "The Aurelia's aft deck at sunset" },
      { ...images.dinner, alt: "Dining table set on board for a private charter" },
    ],
    overview:
      "A 24-metre motor yacht with a shaded aft deck, sun pads on the bow and space for up to twelve guests. The route is yours: hug the coastline, anchor for a swim off Garraf, or stay out for the last light over the city.",
    highlights: [
      "Skipper and onboard host for the whole charter",
      "Swim stop with paddleboards and snorkel kit",
      "Flexible route—agreed with the captain on the day",
    ],
    schedule: [
      { time: "Start", label: "Board at your chosen start time" },
      { time: "First hour", label: "Cruise the waterfront past Barceloneta" },
      { time: "Mid-charter", label: "Anchor for a swim or lunch on deck" },
      { time: "Return", label: "Golden-hour approach back into Port Vell" },
    ],
    inclusions: ["Skipper & host", "Fuel for the coastal route", "Soft drinks, water & ice", "Towels and snorkel kit"],
    exclusions: ["Catering (available as an extra)", "Mooring fees outside Barcelona", "Gratuities"],
    meetingPoint: {
      name: "Port Vell Marina — Pier B",
      address: "Moll de la Fusta, 08039 Barcelona",
      instructions: "Your host meets you at the Pier B gate 15 minutes before departure. Soft-soled shoes please.",
    },
    policies: [
      "Quoted per charter, not per guest. Party size up to 12.",
      "Your quote is held for 72 hours once issued.",
      ...standardPolicies,
    ],
    options: {
      timeLabel: "Start time",
      times: ["10:00", "12:00", "14:00", "16:00", "18:00"],
      durations: [
        { id: "2h", label: "2 hours" },
        { id: "4h", label: "4 hours" },
        { id: "6h", label: "6 hours" },
        { id: "8h", label: "Full day · 8 hours" },
      ],
      extras: [
        { id: "catering", label: "Mediterranean catering" },
        { id: "cava", label: "Cava & fresh fruit" },
        { id: "seabob", label: "Seabob water scooter" },
        { id: "photographer", label: "Onboard photographer" },
      ],
      guests: { min: 1, max: 12, label: "Party size", note: "Priced per charter — party size does not change the unit." },
    },
    placeholder: true,
  },

  // ───────────────────────────── Sunset (instant) ─────────────────────────────
  {
    slug: "golden-hour-cruise",
    category: "sunset",
    title: "Golden Hour Cruise",
    tripType: "Sunset Cruises",
    index: "02",
    shortName: "Sunset",
    time: "18:30",
    meta: "Port Vell · 2 hours",
    description:
      "A two-hour sail timed to the last light, with an open deck and a chilled welcome drink.",
    chapter: {
      headline: ["Catch the city", "turning gold."],
      copy: "A two-hour sail timed to the last light, with an open deck, a chilled welcome drink and nowhere else to be.",
      cta: "Find a sunset cruise",
    },
    location: "Port Vell, Barcelona",
    duration: "2 hours",
    highlight: "Chilled welcome drink on the open deck",
    price: { from: 65, unit: "per_guest", currency: "USD" },
    bookingMode: "instant",
    image: images.sunset,
    gallery: [
      images.sunset,
      { ...images.yacht, alt: "The cruise vessel on calm water before sunset" },
      { ...images.dinner, alt: "Lounge seating set for evening guests" },
    ],
    overview:
      "A two-hour sail timed to the last light. Find a spot on the open deck, take a chilled welcome drink, and watch the city turn gold from the water.",
    highlights: ["Departure timed to sunset", "Open upper deck with lounge seating", "Small groups — maximum 24 guests"],
    schedule: [
      { time: "−20 min", label: "Boarding at Port Vell" },
      { time: "0:00", label: "Cast off along the waterfront" },
      { time: "1:00", label: "Sunset off the Barceloneta coast" },
      { time: "2:00", label: "Return to Port Vell" },
    ],
    inclusions: ["Welcome drink (cava or soft drink)", "Open-deck seating", "Blankets on cooler evenings"],
    exclusions: ["Additional drinks from the bar", "Hotel transfers"],
    meetingPoint: {
      name: "Port Vell — Golden Hour kiosk",
      address: "Moll de Drassanes, 08039 Barcelona",
      instructions: "Show your booking reference at the kiosk. Boarding closes 5 minutes before departure.",
    },
    policies: standardPolicies,
    options: {
      timeLabel: "Departure slot",
      times: ["18:30", "19:15", "20:00"],
      extras: [
        { id: "cava-bottle", label: "Bottle of cava", price: 38, unit: "per_booking" },
        { id: "front-row", label: "Reserved front-row seating", price: 12, unit: "per_guest" },
        { id: "photo", label: "Sunset photo package", price: 25, unit: "per_booking" },
      ],
      guests: { min: 1, max: 12, label: "Guests" },
    },
    placeholder: true,
  },

  // ───────────────────────────── Dinner (instant) ─────────────────────────────
  {
    slug: "skyline-dinner-cruise",
    category: "dinner",
    title: "Skyline Dinner Cruise",
    tripType: "Dinner Cruises",
    index: "03",
    shortName: "Dinner",
    time: "20:00",
    meta: "Barcelona marina · 3 hours",
    description:
      "Seasonal plates, a thoughtfully set table and a city that changes with every course.",
    chapter: {
      headline: ["The skyline,", "served with dinner."],
      copy: "Seasonal plates, a thoughtfully set table and a city that changes with every course. Choose your menu and settle in.",
      cta: "Plan a dinner cruise",
    },
    location: "Barcelona Marina",
    duration: "3 hours",
    highlight: "Four-course seasonal menu, live acoustic set",
    price: { from: 95, unit: "per_guest", currency: "USD" },
    bookingMode: "instant",
    image: images.dinner,
    gallery: [
      images.dinner,
      { ...images.sunset, alt: "View from the dining deck at dusk" },
      { ...images.yacht, alt: "The dinner vessel leaving the marina" },
    ],
    overview:
      "Seasonal plates, a thoughtfully set table and a city that changes with every course. A three-hour evening on the water with a live acoustic set between courses.",
    highlights: ["Four-course seasonal menu", "Live acoustic set", "Window or deck seating"],
    schedule: [
      { time: "−20 min", label: "Boarding and welcome cava" },
      { time: "0:00", label: "Starters as the boat leaves the marina" },
      { time: "1:15", label: "Mains off the Montjuïc headland" },
      { time: "3:00", label: "Dessert and return" },
    ],
    inclusions: ["Four-course menu", "Welcome cava", "Water & coffee", "Live music"],
    exclusions: ["Wine pairing (available as a package)", "Gratuities"],
    meetingPoint: {
      name: "Barcelona Marina — Dining pier",
      address: "Moll de la Barceloneta, 08039 Barcelona",
      instructions: "Smart-casual dress. Dietary requirements can be added to your booking.",
    },
    policies: standardPolicies,
    options: {
      timeLabel: "Sailing time",
      times: ["19:30", "20:00", "20:30"],
      package: {
        label: "Dining package",
        choices: [
          { id: "classic", label: "Classic menu", description: "Four courses, deck seating", price: 0, unit: "per_guest" },
          { id: "window", label: "Window table", description: "Four courses, reserved window seat", price: 20, unit: "per_guest" },
          { id: "pairing", label: "Chef's pairing", description: "Window table plus wine pairing", price: 45, unit: "per_guest" },
        ],
      },
      extras: [{ id: "celebration", label: "Celebration cake", price: 30, unit: "per_booking" }],
      guests: { min: 1, max: 12, label: "Guests" },
    },
    placeholder: true,
  },

  // ───────────────────────────── Casinos (instant) ─────────────────────────────
  {
    slug: "casino-night",
    category: "casinos",
    title: "Casino Night",
    tripType: "Casino Nights",
    index: "04",
    shortName: "Casinos",
    time: "23:00",
    meta: "Port Olímpic · Evening entry",
    description:
      "Hosted entry, a welcome drink and your choice of gaming pass arranged before arrival.",
    chapter: {
      headline: ["When the lights", "come on."],
      copy: "Trade open water for an intimate gaming room. Your visit, pass and preferred table—all arranged before arrival.",
      cta: "Plan a casino night",
    },
    location: "Port Olímpic, Barcelona",
    duration: "Entry 21:00–02:00",
    highlight: "Hosted entry and a welcome drink",
    price: { from: 40, unit: "per_guest", currency: "USD" },
    bookingMode: "instant",
    image: images.casino,
    gallery: [images.casino, { ...images.dinner, alt: "Lounge bar beside the gaming floor" }],
    overview:
      "Trade open water for an intimate gaming room. Hosted entry, a welcome drink and your choice of gaming pass—arranged before you arrive.",
    highlights: ["Skip-the-queue hosted entry", "Welcome drink at the bar", "Choice of gaming pass"],
    schedule: [
      { time: "Entry", label: "Arrive within your entry window" },
      { time: "On arrival", label: "Host check-in and welcome drink" },
      { time: "Until 05:00", label: "Gaming floor open" },
    ],
    inclusions: ["Hosted entry", "Welcome drink", "Gaming pass of your choice"],
    exclusions: ["Gaming chips beyond your pass", "Dinner"],
    meetingPoint: {
      name: "Waterfront casino — Host desk",
      address: "Carrer de la Marina 19–21, 08005 Barcelona",
      instructions: "Valid photo ID required. Smart dress code; no sportswear.",
    },
    policies: ["Guests must be 18 or over with valid photo ID."],
    options: {
      timeLabel: "Entry window",
      times: ["21:00–23:00", "23:00–01:00", "01:00–02:00"],
      package: {
        label: "Pass tier",
        choices: [
          { id: "classic", label: "Classic pass", description: "Entry, welcome drink", price: 0, unit: "per_guest" },
          { id: "gold", label: "Gold pass", description: "Plus $25 in chips & lounge access", price: 30, unit: "per_guest" },
          { id: "vip", label: "VIP pass", description: "Reserved table & host", price: 80, unit: "per_guest" },
        ],
      },
      guests: { min: 1, max: 8, label: "Eligible guests", note: "All guests must be 18+ with photo ID." },
    },
    placeholder: true,
  },
];

export function getExperience(slug: string | null | undefined): Experience | undefined {
  if (!slug) return undefined;
  return experiences.find((experience) => experience.slug === slug);
}

export function getExperiencesByCategory(category: CategorySlug): Experience[] {
  return experiences.filter((experience) => experience.category === category);
}
