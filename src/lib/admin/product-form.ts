import { z } from "zod";
import { images } from "../../content/images";
import type { Choice, ExperienceOptions, ProductRecord, ImageAsset, PriceRule } from "../../content/types";
import { MAX_EXTRAS } from "../booking/schema";
import { imageFromKey } from "../media";

const TEXT_FIELDS = [
  "title", "tripType", "description", "location", "duration", "highlight", "overview", "company",
] as const;
const LIST_FIELDS = ["highlights", "inclusions", "exclusions", "policies"] as const;

/** Every top-level record key the admin form can edit. */
export const PRODUCT_FORM_FIELDS: readonly string[] = [
  ...TEXT_FIELDS, ...LIST_FIELDS, "own", "featured", "schedule", "meetingPoint", "image", "gallery",
  "price", "bookingMode", "options", "enabled", "bookingOpensOn", "bookingClosesOn", "blockedDates", "priceRules",
];

export const CHOICE_GROUPS = ["options.durations", "options.extras", "options.package.choices"] as const;

const str = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
};
const lines = (value: string) => value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
const num = (value: string) => (value === "" ? NaN : Number(value));

/** Library image by key; an unknown key yields an empty src that validation rejects. */
/** A library or uploaded-media key to its image. Unknown keys give an empty src, which validation rejects. */
function libraryImage(key: string, alt: string): ImageAsset {
  const base: ImageAsset = imageFromKey(key) ?? { src: "", alt: "", width: 0, height: 0 };
  return { ...base, alt: alt || base.alt };
}

function choiceRows(form: FormData, group: string): Choice[] {
  const col = (name: string) => form.getAll(`${group}.${name}`).map((v) => (typeof v === "string" ? v.trim() : ""));
  const [ids, labels, descriptions, prices, units] = ["id", "label", "description", "price", "unit"].map(col);
  return ids.flatMap((id, i) => {
    if (!id && !labels[i]) return [];
    const choice: Choice = { id, label: labels[i] ?? "" };
    if (descriptions[i]) choice.description = descriptions[i];
    if (prices[i]) choice.price = Number(prices[i]);
    if (units[i]) choice.unit = units[i] as Choice["unit"];
    return [choice];
  });
}

function ruleRows(form: FormData): PriceRule[] {
  const col = (name: string) => form.getAll(`priceRules.${name}`).map((v) => (typeof v === "string" ? v.trim() : ""));
  const [ids, labels, froms, tos, kinds, values] = ["id", "label", "from", "to", "kind", "value"].map(col);
  return ids.flatMap((id, i) =>
    !id && !labels[i] && !froms[i] && !tos[i] ? [] : [{ id, label: labels[i] ?? "", from: froms[i] ?? "", to: tos[i] ?? "", kind: kinds[i] as PriceRule["kind"], value: num(values[i] ?? "") }],
  );
}

function parseOptions(form: FormData): ExperienceOptions {
  const options: ExperienceOptions = {
    timeLabel: str(form, "options.timeLabel"),
    times: lines(str(form, "options.times")),
    guests: {
      min: num(str(form, "options.guests.min")),
      max: num(str(form, "options.guests.max")),
      label: str(form, "options.guests.label"),
    },
  };
  const note = str(form, "options.guests.note");
  if (note) options.guests.note = note;
  const durations = choiceRows(form, "options.durations");
  if (durations.length) options.durations = durations;
  const packageLabel = str(form, "options.package.label");
  const packageChoices = choiceRows(form, "options.package.choices");
  if (packageLabel || packageChoices.length) options.package = { label: packageLabel, choices: packageChoices };
  const extras = choiceRows(form, "options.extras");
  if (extras.length) options.extras = extras;
  return options;
}

/**
 * Turns the admin form into the record keys it submitted. Keys whose inputs are absent (read-only, disabled) are
 * left out, so they never overwrite stored values. Values are not validated here: see `validateProduct`.
 */
export function parseProductForm(form: FormData): Partial<ProductRecord> {
  const out: Record<string, unknown> = {};
  for (const key of TEXT_FIELDS) if (form.has(key)) out[key] = str(form, key);
  for (const key of LIST_FIELDS) if (form.has(key)) out[key] = lines(str(form, key));
  if (form.has("schedule"))
    out.schedule = lines(str(form, "schedule")).map((line) => {
      const dash = line.indexOf("—");
      return dash < 0 ? { time: "", label: line } : { time: line.slice(0, dash).trim(), label: line.slice(dash + 1).trim() };
    });
  if (form.has("meetingPoint.name"))
    out.meetingPoint = {
      name: str(form, "meetingPoint.name"),
      address: str(form, "meetingPoint.address"),
      instructions: str(form, "meetingPoint.instructions"),
    };
  if (form.has("image.key")) out.image = libraryImage(str(form, "image.key"), str(form, "image.alt"));
  if (form.has("gallery"))
    out.gallery = lines(str(form, "gallery")).map((line) => {
      const bar = line.indexOf("|");
      return bar < 0 ? libraryImage(line, "") : libraryImage(line.slice(0, bar).trim(), line.slice(bar + 1).trim());
    });
  if (form.has("price.from")) {
    const from = str(form, "price.from");
    out.price = { from: from === "" ? null : Number(from), unit: str(form, "price.unit"), currency: "INR" };
  }
  if (form.has("bookingMode")) out.bookingMode = str(form, "bookingMode");
  if (form.has("options.timeLabel")) out.options = parseOptions(form);
  for (const key of ["enabled", "own", "featured"]) if (form.has(key)) out[key] = str(form, key) === "true";
  for (const key of ["bookingOpensOn", "bookingClosesOn"]) if (form.has(key)) out[key] = str(form, key) || null;
  // The marker is always sent by the editor, so removing the last rule still reaches the server as an empty list.
  if (form.has("priceRules.present")) out.priceRules = ruleRows(form);
  if (form.has("blockedDates")) out.blockedDates = [...new Set(lines(str(form, "blockedDates")))];
  return out as Partial<ProductRecord>;
}

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use dates like 2027-01-31.")
  .refine((s) => !Number.isNaN(Date.parse(s)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s), "Not a real date.");

const loose = z.string().trim().max(5000);
const required = loose.min(1, "Required.");

type KnownImage = Pick<ImageAsset, "src" | "width" | "height" | "position">;
const sameImage = (a: KnownImage, b: KnownImage) => a.src === b.src && a.width === b.width && a.height === b.height && a.position === b.position;

const libraryImageSchema = (text: z.ZodString, draft: boolean, media: readonly KnownImage[]) =>
  z
    .object({ src: z.string(), alt: text, width: z.number(), height: z.number(), position: z.string().optional() })
    .refine(
      (img) =>
        (draft && img.src === "") ||
        Object.values(images).some((lib: ImageAsset) => sameImage(lib, img)) ||
        media.some((m) => sameImage({ ...m, position: undefined }, img)),
      "Choose a photo from the image library.",
    );

const choicesSchema = (text: z.ZodString) => z
  .array(
    z.object({
      id: z.string().regex(/^[a-z0-9-]{1,40}$/, "Ids use lowercase letters, digits and dashes."),
      label: text,
      description: z.string().max(500).optional(),
      price: z.number("Enter a number.").nonnegative().optional(),
      unit: z.enum(["per_guest", "per_booking"]).optional(),
    }),
  )
  .max(MAX_EXTRAS)
  .refine((rows) => new Set(rows.map((r) => r.id)).size === rows.length, "Each choice needs a unique id.");

/** `draft` is for hidden products: they may be saved half-filled, but every value still has the right shape. */
function productSchema(draft: boolean, media: readonly KnownImage[]) {
  const text = draft ? loose : required;
  const list = z.array(required).max(50);
  const choices = choicesSchema(text);
  const libraryImage = libraryImageSchema(text, draft, media);
  return z
  .object({
    title: required, company: required, own: z.boolean(), featured: z.boolean(),
    tripType: text, description: text, location: text, duration: text, highlight: text, overview: text,
    highlights: list, inclusions: list, exclusions: list, policies: list,
    schedule: z.array(z.object({ time: z.string().trim().min(1, "Write each line as “time — label”."), label: text })).max(30),
    meetingPoint: z.object({ name: text, address: text, instructions: text }),
    image: libraryImage,
    gallery: z.array(libraryImage).min(draft ? 0 : 1, "Add at least one photo.").max(20),
    price: z
      .object({
        from: z.number("Enter a number.").nonnegative().nullable(),
        unit: z.enum(["per_guest", "per_charter", "quote"]),
        currency: z.literal("INR"),
      })
      .refine((p) => p.from !== null || p.unit === "quote", { path: ["from"], message: "Enter a price, or set the unit to quote." }),
    bookingMode: z.enum(["instant", "quote"]),
    options: z.object({
      timeLabel: text,
      times: z.array(required).min(draft ? 0 : 1, "Add at least one time.").max(30),
      durations: choices.optional(),
      package: z.object({ label: text, choices: choices.refine((c) => draft || c.length > 0, "Add at least one choice.") }).optional(),
      extras: choices.optional(),
      guests: z
        .object({
          min: z.number("Enter a number.").int().min(1),
          max: z.number("Enter a number.").int().max(500),
          label: text,
          note: z.string().max(500).optional(),
        })
        .refine((g) => g.max >= g.min, { path: ["max"], message: "Max must be at least min." }),
    }),
    enabled: z.boolean(),
    bookingOpensOn: isoDate.nullable(),
    bookingClosesOn: isoDate.nullable(),
    blockedDates: z.array(isoDate).max(366),
    priceRules: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-z0-9-]{1,40}$/, "Each rule needs an id."),
            label: text.max(60),
            from: isoDate,
            to: isoDate,
            kind: z.enum(["set", "percent"]),
            value: z.number("Enter a number."),
          })
          .refine((r) => r.to >= r.from, { path: ["to"], message: "End date must be on or after the start date." })
          .refine((r) => (r.kind === "set" ? r.value >= 0 : r.value >= -90 && r.value <= 300), { path: ["value"], message: "A flat price is 0 or more; a change is between -90% and 300%." }),
      )
      .max(30),
  })
  .refine((r) => (r.bookingMode === "quote") === (r.price.unit === "quote"), {
    path: ["bookingMode"],
    message: "Booking mode must be quote exactly when the price unit is quote.",
  })
  .refine((r) => !r.bookingOpensOn || !r.bookingClosesOn || r.bookingClosesOn >= r.bookingOpensOn, {
    path: ["bookingClosesOn"],
    message: "Closing date must be on or after the opening date.",
  });
}

export type ValidatedProduct = z.infer<ReturnType<typeof productSchema>>;

export type ValidateProductOptions = {
  draft?: boolean;
  /** Uploaded photos that exist (from the `media` table). Without it only library photos pass, as before. */
  media?: readonly { src: string; width: number; height: number }[];
};

/** Validates a whole (merged) record, nested values included. Error keys are dotted paths without array indexes. */
export function validateProduct(
  input: unknown,
  { draft = false, media = [] }: ValidateProductOptions = {},
): { ok: true; data: ValidatedProduct } | { ok: false; errors: Record<string, string> } {
  const parsed = productSchema(draft, media).safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  const errors: Record<string, string> = {};
  for (const { path, message } of parsed.error.issues) {
    const key = path.filter((p) => typeof p !== "number").join(".") || "form";
    errors[key] ??= message;
  }
  return { ok: false, errors };
}
