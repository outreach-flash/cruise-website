import { z } from "zod";
import { images } from "../../content/images";
import type { Experience, ImageAsset } from "../../content/types";

const TEXT_FIELDS = ["title", "tripType", "shortName", "time", "meta", "description", "index"] as const;

/** Every top-level key the group form can edit (`enabled` is the Live switch). */
export const GROUP_FORM_FIELDS: readonly string[] = [...TEXT_FIELDS, "chapter", "image", "enabled"];

const str = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
};

/** Keys whose inputs are absent (read-only, disabled) are left out, so they never overwrite stored values. */
export function parseGroupForm(form: FormData): Partial<Experience> & { enabled?: boolean } {
  const out: Record<string, unknown> = {};
  for (const key of TEXT_FIELDS) if (form.has(key)) out[key] = str(form, key);
  if (form.has("chapter.copy"))
    out.chapter = {
      headline: [str(form, "chapter.headline1"), str(form, "chapter.headline2")],
      copy: str(form, "chapter.copy"),
      cta: str(form, "chapter.cta"),
    };
  if (form.has("image.key")) {
    const key = str(form, "image.key");
    const base: ImageAsset = Object.hasOwn(images, key) ? images[key as keyof typeof images] : { src: "", alt: "", width: 0, height: 0 };
    out.image = { ...base, alt: str(form, "image.alt") || base.alt };
  }
  if (form.has("enabled")) out.enabled = str(form, "enabled") === "true";
  return out;
}

const loose = z.string().trim().max(5000);
const required = loose.min(1, "Required.");

/** `draft` is for hidden groups: they may be saved half-filled, but every value still has the right shape. */
function groupSchema(draft: boolean) {
  const text = draft ? loose : required;
  return z.object({
    title: text, tripType: text, shortName: text, time: text, meta: text, description: text, index: text,
    chapter: z.object({ headline: z.tuple([text, text]), copy: text, cta: text }),
    image: z
      .object({ src: draft ? z.string() : z.string().min(1, "Choose a photo."), alt: text, width: z.number(), height: z.number(), position: z.string().optional() })
      .refine(
        (img) => (draft && img.src === "") || Object.values(images).some((lib: ImageAsset) => lib.src === img.src && lib.width === img.width && lib.height === img.height && lib.position === img.position),
        "Choose a photo from the image library.",
      ),
    enabled: z.boolean(),
  });
}

export type ValidatedGroup = z.infer<ReturnType<typeof groupSchema>>;

/** Validates a whole (merged) group record. Error keys are dotted paths without array indexes. */
export function validateGroup(
  input: unknown,
  { draft = false }: { draft?: boolean } = {},
): { ok: true; data: ValidatedGroup } | { ok: false; errors: Record<string, string> } {
  const parsed = groupSchema(draft).safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  const errors: Record<string, string> = {};
  for (const { path, message } of parsed.error.issues) {
    const key = path.filter((p) => typeof p !== "number").join(".") || "form";
    errors[key] ??= message;
  }
  return { ok: false, errors };
}
