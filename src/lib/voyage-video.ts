/**
 * Resolve the per-chapter video timestamps for the Voyage stage.
 *
 * Returns exactly `count` timestamps in `[0, duration]`. When `configured`
 * has one entry per chapter, those values are used (clamped); otherwise the
 * times fall back to evenly spaced across the video so the config can never
 * misalign the chapters.
 */
export function resolveChapterTimes(configured: readonly number[], count: number, duration: number): number[] {
  const max = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const clamp = (t: number) => Math.min(Math.max(t, 0), max);

  if (count <= 1) {
    return [0];
  }

  if (configured.length === count) {
    return configured.map(clamp);
  }

  return Array.from({ length: count }, (_, i) => clamp(max * (i / (count - 1))));
}
