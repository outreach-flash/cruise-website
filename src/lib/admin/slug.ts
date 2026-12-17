export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

/** `taken` must hold every slug in the table, deleted rows included: the slug is the primary key. */
export function uniqueSlug(title: string, taken: ReadonlySet<string>): string {
  const base = slugify(title) || "item";
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const next = `${base}-${n}`;
    if (!taken.has(next)) return next;
  }
}
