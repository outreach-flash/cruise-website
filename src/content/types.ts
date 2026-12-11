/**
 * Content model. Mirrors the Phase 1 Payload CMS collections
 * (categories, experiences, packages/extras) so only the data source changes later.
 */

export type CategorySlug = "yachts" | "sunset" | "dinner" | "casinos";

/** Price units are data, not decoration (PRD §2). */
export type PriceUnit = "per_guest" | "per_charter" | "quote";

/** instant = pay & confirm online; quote = operator prices it first (PRD decision, Phase 1). */
export type BookingMode = "instant" | "quote";

export type Currency = "USD";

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

export interface Experience {
  slug: string;
  category: CategorySlug;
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

export interface Category {
  slug: CategorySlug;
  index: string;
  name: string;
  /** Short label for chips / chapter nav */
  shortName: string;
  time: string;
  meta: string;
  description: string;
  priceLabel: string;
  priceValue: string;
  priceSuffix?: string;
  image: ImageAsset;
  /** Experience pre-selected when this category is chosen in the home planner */
  featured: string;
  chapter: {
    headline: [string, string];
    copy: string;
    cta: string;
  };
  hero: {
    eyebrow: string;
    headline: [string, string];
    intro: string;
  };
}
