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

/**
 * Map a timeline position (as yielded by `progress * timeline.duration()` on
 * the Voyage ScrollTrigger) to the video time the player should chase:
 * linear between consecutive chapter times, pegged at the last chapter time
 * once the final boundary has passed.
 */
export function chapterTargetTime(chapterTimes: readonly number[], count: number, position: number): number {
  if (count <= 1 || chapterTimes.length < 2) {
    return chapterTimes[0] ?? 0;
  }

  const index = Math.min(count - 2, Math.floor(position));
  const local = Math.min(1, position - index);
  const from = chapterTimes[index];
  const to = chapterTimes[index + 1];
  return from + (to - from) * local;
}
