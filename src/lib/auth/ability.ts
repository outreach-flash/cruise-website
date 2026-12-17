import { createMongoAbility, AbilityBuilder, type MongoAbility } from "@casl/ability";
import { permittedFieldsOf } from "@casl/ability/extra";
import type { StaffUser } from "./dal";

export type Action = "read" | "update" | "manage";
export type Subject = "Experience" | "Booking" | "Product" | "BookingField" | "User" | "all";
export type AppAbility = MongoAbility<[Action, Subject]>;

// Group (experience) content an editor may change; create, delete, move and `enabled` stay owner-only.
export const EDITOR_EXPERIENCE_FIELDS: readonly string[] = [
  "title", "tripType", "shortName", "meta", "description", "chapter", "image", "time", "index",
];

// `options` (choice labels and prices together) is owner-only: editors cannot edit choices this round.
export const EDITOR_PRODUCT_FIELDS: readonly string[] = [
  "title", "tripType", "shortName", "meta", "description", "chapter", "location", "duration",
  "highlight", "overview", "highlights", "schedule", "inclusions", "exclusions", "meetingPoint",
  "policies", "image", "gallery",
];

export function defineAbilityFor(user: StaffUser): AppAbility {
  const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);
  if (user.role === "owner") {
    can("manage", "all");
  } else {
    can("read", "Experience");
    can("update", "Experience", [...EDITOR_EXPERIENCE_FIELDS]);
    can("read", "Product");
    can("update", "Product", [...EDITOR_PRODUCT_FIELDS]);
  }
  return build();
}

/** Keeps only the input keys the ability allows; a field-less rule (owner) allows all of them. */
export function pickPermitted(
  ability: AppAbility,
  action: Action,
  subject: Subject,
  input: Record<string, unknown>,
): Record<string, unknown> {
  const allowed = new Set(
    permittedFieldsOf(ability, action, subject, { fieldsFrom: (rule) => rule.fields || Object.keys(input) }),
  );
  return Object.fromEntries(Object.entries(input).filter(([k]) => allowed.has(k)));
}
