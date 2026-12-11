import { z } from "zod";

const name = z.string().trim().min(2, "Please enter your name.");
const email = z.string().trim().email("Please enter a valid email address.");

/** Home "Plan your experience" request (ported from app/src/main.js). */
export function planSchema(minDate: string) {
  return z.object({
    experience: z.string().min(1, "Please choose an experience."),
    date: z
      .string()
      .min(1, "Please choose a date.")
      .refine((v) => v >= minDate, "Please choose today or a future date."),
    guests: z.coerce.number().int().min(1),
    name,
    email,
    notes: z.string().max(1000).optional(),
  });
}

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

export const enquirySchema = z.object({
  name,
  reply: z.string().trim().min(3, "Please give an email or phone number we can reply to."),
  message: z.string().trim().min(10, "Please write a short message (at least 10 characters)."),
  reference: z
    .string()
    .trim()
    .regex(/^$|^WL-[A-Z0-9]{6}$/i, "Booking references look like WL-7K3QX9.")
    .optional(),
});

/** Flatten zod issues into { field: message } (first message wins). */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
