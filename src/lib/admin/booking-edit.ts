import type { ExperienceRecord } from "../../content/types";
import { MAX_EXTRAS } from "../booking/schema";
import { showValue, validateCustomValues, type CustomValue, type FieldDef } from "../booking/custom-fields";

/** The only parts of a booking staff may change. Date, guests, contact, experience and received time never are. */
export interface Editable {
  durationId: string | null;
  packageId: string | null;
  extras: string[];
  notes: string | null;
  custom: Record<string, CustomValue>;
}
export interface Change {
  field: string;
  from: unknown;
  to: unknown;
}
export type EditResult = { ok: true; next: Editable; changes: Change[] } | { ok: false; errors: Record<string, string> };

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Checks an edit against the experience's real options, and lists what changed with human labels. */
export function applyBookingEdit(
  exp: ExperienceRecord,
  current: Editable,
  input: { durationId: string; packageId: string; extras: string[]; notes: string; custom: Record<string, unknown> },
  staffFields: FieldDef[],
): EditResult {
  const { options } = exp;
  const errors: Record<string, string> = {};

  const durations = options.durations ?? [];
  const durationId = input.durationId;
  // A value the booking already has stays valid even if the experience no longer offers it; only a *new* pick is checked.
  const keeps = (id: string, saved: string | null) => id === (saved ?? "");
  if (!keeps(durationId, current.durationId) && (durations.length ? !durations.some((d) => d.id === durationId) : durationId)) errors.durationId = "Choose one of the listed durations.";

  const pkg = options.package?.choices ?? [];
  const packageId = input.packageId;
  if (!keeps(packageId, current.packageId) && (pkg.length ? !pkg.some((c) => c.id === packageId) : packageId)) errors.packageId = "Choose one of the listed options.";

  const extras = [...new Set(input.extras)];
  const known = new Set((options.extras ?? []).map((e) => e.id));
  if (extras.length > MAX_EXTRAS || extras.some((id) => !known.has(id) && !current.extras.includes(id))) errors.extras = "One of the extras is not offered for this experience.";
  const order = (options.extras ?? []).map((e) => e.id);
  extras.sort((a, b) => order.indexOf(a) - order.indexOf(b));

  const notes = input.notes.trim();
  if (notes.length > 1000) errors.notes = "Notes can be up to 1000 characters.";

  const checked = validateCustomValues(staffFields, input.custom);
  for (const [k, v] of Object.entries(checked.errors)) errors[`custom.${k}`] = v;
  if (Object.keys(errors).length) return { ok: false, errors };

  // Customer answers and anything staff cannot see stay exactly as they were.
  const staffKeys = new Set(staffFields.map((f) => f.key));
  const custom = { ...Object.fromEntries(Object.entries(current.custom).filter(([k]) => !staffKeys.has(k))), ...checked.values };

  const next: Editable = { durationId: durationId || null, packageId: packageId || null, extras, notes: notes || null, custom };
  const label = (list: { id: string; label: string }[], id: string | null) => (id ? (list.find((x) => x.id === id)?.label ?? id) : "—");
  const changes: Change[] = [];
  if ((current.durationId ?? "") !== durationId) changes.push({ field: "Duration", from: label(durations, current.durationId), to: label(durations, next.durationId) });
  if ((current.packageId ?? "") !== packageId) changes.push({ field: options.package?.label ?? "Package", from: label(pkg, current.packageId), to: label(pkg, next.packageId) });
  const sortedCurrent = [...current.extras].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  if (!same(sortedCurrent, extras)) {
    const names = (ids: string[]) => ids.map((id) => label(options.extras ?? [], id)).join(", ") || "—";
    changes.push({ field: "Extras", from: names(sortedCurrent), to: names(extras) });
  }
  if ((current.notes ?? "") !== notes) changes.push({ field: "Notes", from: current.notes || "—", to: notes || "—" });
  for (const f of staffFields) {
    if (current.custom[f.key] !== custom[f.key]) changes.push({ field: f.label, from: showValue(current.custom[f.key], f.type), to: showValue(custom[f.key], f.type) });
  }
  return { ok: true, next, changes };
}
