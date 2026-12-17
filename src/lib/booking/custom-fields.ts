import { formatDate } from "./format";

/** Client-defined booking questions: which ones apply, and checking the answers. Pure, so server actions and tests share it. */
export const FIELD_TYPES = ["text", "longtext", "number", "yesno", "choice", "date"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_TYPE_LABELS = [
  ["text", "Short text"],
  ["longtext", "Long text"],
  ["number", "Number"],
  ["yesno", "Yes / no"],
  ["choice", "Choice of options"],
  ["date", "Date"],
] as const;
export type CustomValue = string | number | boolean;

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options: string[];
  filledBy: "staff" | "customer";
  required: boolean;
  enabled: boolean;
  experiences: string[];
}

/** Enabled fields for one experience, optionally only those a given side fills in. */
export const fieldsFor = (defs: FieldDef[], slug: string, filledBy?: FieldDef["filledBy"]) =>
  defs.filter((d) => d.enabled && (!d.experiences.length || d.experiences.includes(slug)) && (!filledBy || d.filledBy === filledBy));

/** Booking fields are scoped by the experience group, never by the product slug. Only what the form renders goes to the browser. */
export const guestFieldsFor = (defs: FieldDef[], experienceSlug: string) =>
  fieldsFor(defs, experienceSlug, "customer").map(({ key, label, type, options, required }) => ({ key, label, type, options, required }));

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks `input` against `defs` and returns the cleaned answers. Keys with no matching definition are dropped, an empty
 * optional answer is left out, and every error is keyed by the field key.
 */
export function validateCustomValues(defs: FieldDef[], input: Record<string, unknown>) {
  const values: Record<string, CustomValue> = {};
  const errors: Record<string, string> = {};
  for (const d of defs) {
    const raw = input[d.key];
    const blank = raw === undefined || raw === null || raw === "" || (d.type === "yesno" && raw === false && !d.required);
    if (blank) {
      if (d.required) errors[d.key] = "This is required.";
      continue;
    }
    if (d.type === "yesno") {
      const v = raw === true || raw === "true" || raw === "on";
      if (d.required && !v) errors[d.key] = "This is required.";
      else values[d.key] = v;
    } else if (d.type === "number") {
      const n = typeof raw === "number" ? raw : Number(raw);
      if (!Number.isFinite(n)) errors[d.key] = "Enter a number.";
      else values[d.key] = n;
    } else if (d.type === "date") {
      const s = String(raw);
      if (!ISO.test(s) || Number.isNaN(Date.parse(s)) || !new Date(`${s}T00:00:00Z`).toISOString().startsWith(s)) errors[d.key] = "Enter a valid date.";
      else values[d.key] = s;
    } else {
      const s = String(raw).trim();
      if (d.type === "choice" && !d.options.includes(s)) errors[d.key] = "Choose one of the options.";
      else if (s.length > (d.type === "longtext" ? 1000 : 200)) errors[d.key] = "That is too long.";
      else if (s) values[d.key] = s;
      else if (d.required) errors[d.key] = "This is required.";
    }
  }
  return { values, errors };
}

/** A stored answer as text for tables and summaries. */
export const showValue = (v: CustomValue | undefined, type?: FieldType) =>
  v === undefined ? "—" : typeof v === "boolean" ? (v ? "Yes" : "No") : type === "date" ? formatDate(String(v)) || String(v) : String(v);
