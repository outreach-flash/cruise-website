/**
 * Content model. Mirrors the Phase 1 Payload CMS collections
 * (experiences, packages/extras) so only the data source changes later.
 */


/** Price units are data, not decoration (PRD §2). */
export type PriceUnit = "per_guest" | "per_charter" | "quote";

/** instant = pay & confirm online; quote = operator prices it first (PRD decision, Phase 1). */
export type BookingMode = "instant" | "quote";

export type Currency = "INR";

export interface ImageAsset {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** CSS object-position */
  position?: string;
}

export interface Choice {
  id: string;
  label: string;
  description?: string;
  /** Add-on price in whole currency units. Omitted = included / on request. */
  price?: number;
  unit?: "per_guest" | "per_booking";
}

export interface ExperienceOptions {
  /** e.g. "Sailing time", "Departure slot", "Entry window", "Start time" */
  timeLabel: string;
  times: string[];
  /** Yacht charter durations */
  durations?: Choice[];
  /** Dining package / seating package / pass tier */
  package?: { label: string; choices: Choice[] };
  extras?: Choice[];
  guests: { min: number; max: number; label: string; note?: string };
}

/** An experience group: home card + Voyage chapter. Its bookable details live on its products. */
export interface Experience {
  slug: string;
  title: string;
  /** Kind of trip shown as subtitle, e.g. "Private Yachts" */
  tripType: string;
  index: string;
  /** Short label for chapter nav */
  shortName: string;
  /** Representative time shown on home cards / chapters */
  time: string;
  /** Card meta line, e.g. "Port Vell · 2 hours" */
  meta: string;
  /** Card copy */
  description: string;
  /** Home Voyage chapter copy */
  chapter: { headline: [string, string]; copy: string; cta: string };
  image: ImageAsset;
}

/** An experience group as stored in D1. */
export type ExperienceRecord = Experience & {
  enabled: boolean;
  sortOrder: number;
  deletedAt: string | null;
  updatedAt: string;
};

/** One bookable offering inside an experience. */
export interface Product {
  slug: string;
  title: string;
  /** Card subtitle */
  tripType: string;
  /** Card copy */
  description: string;
  location: string;
  /** Duration or entry window */
  duration: string;
  /** One distinguishing inclusion (PRD §2 card anatomy) */
  highlight: string;
  price: { from: number | null; unit: PriceUnit; currency: Currency };
  bookingMode: BookingMode;
  image: ImageAsset;
  gallery: ImageAsset[];
  overview: string;
  highlights: string[];
  schedule: { time: string; label: string }[];
  inclusions: string[];
  exclusions: string[];
  meetingPoint: { name: string; address: string; instructions: string };
  policies: string[];
  options: ExperienceOptions;
  /** True until the operator supplies approved content (PRD §7). */
  placeholder: boolean;
}

/** A date range with its own base price: "set" replaces it with `value`, "percent" changes it by `value` percent. */
export interface PriceRule {
  id: string;
  label: string;
  from: string;
  to: string;
  kind: "set" | "percent";
  value: number;
}

/** A product as stored in D1: content plus admin-controlled availability. */
export type ProductRecord = Product & {
  experienceSlug: string;
  /** Admin-only: the company that runs it. Never shown to guests. */
  company: string;
  /** Admin-only: true when The Waterline runs it. Never shown to guests. */
  own: boolean;
  featured: boolean;
  deletedAt: string | null;
  enabled: boolean;
  sortOrder: number;
  bookingOpensOn: string | null;
  bookingClosesOn: string | null;
  blockedDates: string[];
  priceRules: PriceRule[];
  updatedAt: string;
};
