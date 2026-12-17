type Row = { slug: string; sortOrder: number };

/**
 * Moves `slug` one step in the list ordered by sortOrder and returns only the rows whose sortOrder changed
 * (empty at either end). Rows are renumbered by position, so tied sortOrders still produce a real move.
 */
export function moveInOrder(rows: Row[], slug: string, dir: "up" | "down"): Row[] {
  const sorted = [...rows].sort((a, b) => a.sortOrder - b.sortOrder);
  const i = sorted.findIndex((r) => r.slug === slug);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= sorted.length) return [];
  [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
  return sorted.map((r, order) => ({ slug: r.slug, sortOrder: order })).filter((r) => rows.find((o) => o.slug === r.slug)!.sortOrder !== r.sortOrder);
}
