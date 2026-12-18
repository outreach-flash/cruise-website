import type { ProductRecord } from "../../content/types";
import { orderProducts } from "../catalog";
import { parseProductForm, validateProduct, type ValidateProductOptions } from "./product-form";

/** The add-product dialog's sections, in the order they are shown. `more` is the collapsed "More details". */
export type NewProductSection = "who" | "guests" | "booking" | "meeting" | "more";

type Group = { id: string; label: string; keys: string[]; section: NewProductSection; required?: boolean };

/**
 * Human names for validation error keys, grouped the way the dialog's checklist shows them. An error key belongs to
 * the first group with a key equal to it or a prefix of it, so `options.guests.label` lands on "Guests label"
 * before the wider "Party size". `required` groups are the go-live checklist.
 */
export const FIELD_GROUPS: readonly Group[] = [
  { id: "company", label: "Company", keys: ["company"], section: "who", required: true },
  { id: "own", label: "Run by", keys: ["own", "featured"], section: "who" },
  { id: "price", label: "Price", keys: ["price", "bookingMode"], section: "who", required: true },
  { id: "title", label: "Title", keys: ["title"], section: "guests", required: true },
  { id: "tripType", label: "Subtitle", keys: ["tripType"], section: "guests", required: true },
  { id: "description", label: "Short description", keys: ["description"], section: "guests", required: true },
  { id: "highlight", label: "Highlight", keys: ["highlight"], section: "guests", required: true },
  { id: "overview", label: "Overview", keys: ["overview"], section: "guests", required: true },
  { id: "location", label: "Location", keys: ["location"], section: "guests", required: true },
  { id: "duration", label: "Duration", keys: ["duration"], section: "guests", required: true },
  { id: "image", label: "Main photo", keys: ["image"], section: "guests", required: true },
  { id: "gallery", label: "Gallery", keys: ["gallery"], section: "guests", required: true },
  { id: "timeLabel", label: "Time question", keys: ["options.timeLabel"], section: "booking", required: true },
  { id: "times", label: "Times", keys: ["options.times"], section: "booking", required: true },
  { id: "guestsLabel", label: "Guests label", keys: ["options.guests.label"], section: "booking", required: true },
  { id: "partySize", label: "Party size", keys: ["options.guests"], section: "booking" },
  { id: "meeting", label: "Meeting point", keys: ["meetingPoint"], section: "meeting", required: true },
  { id: "highlights", label: "Highlights", keys: ["highlights"], section: "more" },
  { id: "schedule", label: "Schedule", keys: ["schedule"], section: "more" },
  { id: "inclusions", label: "Included", keys: ["inclusions"], section: "more" },
  { id: "exclusions", label: "Not included", keys: ["exclusions"], section: "more" },
  { id: "policies", label: "Policies", keys: ["policies"], section: "more" },
  { id: "priceRules", label: "Special prices", keys: ["priceRules"], section: "more" },
  { id: "choices", label: "Durations, extras and packages", keys: ["options"], section: "more" },
  { id: "window", label: "Booking window", keys: ["bookingOpensOn", "bookingClosesOn", "blockedDates", "enabled"], section: "more" },
];

const matches = (key: string, k: string) => key === k || key.startsWith(`${k}.`);
export const groupOf = (key: string) => FIELD_GROUPS.find((g) => g.keys.some((k) => matches(key, k)));

/** Groups with at least one error, in checklist order; each carries its first error key (what to focus). */
export function missingGroups(errors: Record<string, string>): (Group & { key: string })[] {
  const keys = Object.keys(errors);
  return FIELD_GROUPS.flatMap((g) => {
    const key = keys.find((k) => groupOf(k) === g);
    return key ? [{ ...g, key }] : [];
  });
}

/** What still stops a product going live, as human labels ("Main photo", "Meeting point"). */
export function missingLabels(errors: Record<string, string>): string[] {
  const known = missingGroups(errors).map((g) => g.label);
  const unknown = Object.keys(errors).filter((k) => !groupOf(k));
  return [...known, ...unknown];
}

/** Missing fields of a stored product, for the Products table chip. */
export const missingForLive = (record: ProductRecord, media: ValidateProductOptions["media"] = []): string[] => {
  const result = validateProduct(record, { draft: false, media });
  return result.ok ? [] : missingLabels(result.errors);
};

/** A product with nothing filled in yet, with the defaults a blank "Add product" starts from. */
export function blankProduct(experienceSlug = ""): ProductRecord {
  return {
    slug: "", experienceSlug, title: "", company: "", own: false, featured: false,
    tripType: "", description: "", location: "", duration: "", highlight: "", overview: "",
    price: { from: null, unit: "per_guest", currency: "INR" }, bookingMode: "instant",
    image: { src: "", alt: "", width: 0, height: 0 }, gallery: [],
    highlights: [], schedule: [], inclusions: [], exclusions: [], policies: [],
    meetingPoint: { name: "", address: "", instructions: "" },
    options: { timeLabel: "Departure time", times: [], guests: { min: 1, max: 10, label: "Guests" } },
    placeholder: false, deletedAt: null, enabled: false, sortOrder: 0,
    bookingOpensOn: null, bookingClosesOn: null, blockedDates: [], priceRules: [], updatedAt: "",
  };
}

/** A copy keeps every piece of content; who runs it, its name and its featured flag start over (as a partner). */
export function copyFromProduct(source: ProductRecord): ProductRecord {
  return structuredClone({ ...source, slug: "", title: "", company: "", own: false, featured: false, enabled: false });
}

/** The product "Start from" picks by default: the experience's own product in catalog order, else the first. */
export function defaultSource(products: ProductRecord[]): ProductRecord | null {
  const ordered = orderProducts(products);
  return ordered.find((p) => p.own) ?? ordered[0] ?? null;
}

/**
 * What a new product's form becomes before validation, the same in the browser and on the server: the submitted
 * keys over a blank product, never featured, and the main photo standing in as the gallery when that is empty.
 */
export function prepareNewProduct(parsed: Partial<ProductRecord>, enabled = false): ProductRecord {
  const out = { ...blankProduct(), ...parsed, featured: false, enabled };
  if (!out.gallery.length && out.image.src) out.gallery = [out.image];
  return out;
}

/** The add-product check: the full go-live validation, whether the product is added hidden or live. */
export const checkNewProduct = (form: FormData, enabled = false, media: ValidateProductOptions["media"] = []) =>
  validateProduct(prepareNewProduct(parseProductForm(form), enabled), { draft: false, media });

/** A saved in-progress form: which product it started from and its FormData entries. */
export type StoredDraft = { source: string; values: [string, string][] };

/** The form's text entries, the shape a draft is stored in (`ui-` names are control state, not product data). */
export const draftValues = (form: FormData): [string, string][] =>
  [...form.entries()].flatMap(([k, v]) => (typeof v === "string" && !k.startsWith("ui-") ? [[k, v] as [string, string]] : []));

/** The record a restored draft renders from: the draft's values over the product it started from. */
export function withDraft(base: ProductRecord, values: [string, string][]): ProductRecord {
  const form = new FormData();
  for (const [k, v] of values) form.append(k, v);
  return { ...base, ...parseProductForm(form) };
}

export function readStoredDraft(raw: string | null): StoredDraft | null {
  try {
    const d = raw ? (JSON.parse(raw) as StoredDraft) : null;
    return d && typeof d.source === "string" && Array.isArray(d.values) ? d : null;
  } catch {
    return null;
  }
}
