import { z } from "zod";

const name = z.string().trim().min(2, "Please enter your name.");

/** Shared cap: the admin form allows this many extras, and a booking may select all of them. */
export const MAX_EXTRAS = 30;

export const contactMethods = ["email", "phone", "whatsapp"] as const;
export type ContactMethod = (typeof contactMethods)[number];

export const guestContactSchema = z
  .object({
    name,
    method: z.enum(contactMethods),
    value: z.string().trim().min(1, "Please tell us how to reach you."),
    notes: z.string().max(1000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.method === "email" && !z.string().email().safeParse(data.value).success) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "Please enter a valid email address." });
    }
    if (data.method !== "email" && !/^\+?[\d\s().-]{7,}$/.test(data.value)) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "Please enter a valid phone number, including country code." });
    }
  });

/** Wire shape of a booking request. Unknown keys (e.g. a client `total`) are stripped by zod. */
export const bookingRequestSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose a date."),
  time: z.string().min(1, "Please choose a time."),
  durationId: z.string().default(""),
  packageId: z.string().default(""),
  extras: z.array(z.string()).max(MAX_EXTRAS).default([]),
  guests: z.number().int().min(1),
  contact: guestContactSchema,
  /** Answers to client-defined guest fields; checked against the stored definitions on the server. */
  custom: z.record(z.string(), z.unknown()).optional(),
  /** Honeypot: real visitors never fill this. */
  website: z.string().optional(),
});
export type BookingRequest = Omit<z.infer<typeof bookingRequestSchema>, "website">;

/** What we send and show: phone numbers get the dial code unless the guest typed their own "+..." number. */
export function reach(c: { method: ContactMethod; value: string; dial: string }): string {
  const value = c.value.trim();
  return c.method === "email" || value === "" || value.startsWith("+") ? value : `${c.dial.trim()} ${value}`;
}

/** Flatten zod issues into { field: message } (first message wins). */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Moves server error keys the form has no field for into `form`, so the alert shows (and takes focus). */
export function foldUnrenderedErrors(errors: Record<string, string>, renderedKeys: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  const extra: string[] = [];
  for (const [k, v] of Object.entries(errors)) {
    if (k === "form" || renderedKeys.includes(k)) out[k] = v;
    else extra.push(v);
  }
  if (extra.length) out.form = [out.form, ...extra].filter(Boolean).join(" ");
  return out;
}
