# Voyage scroll-driven video background — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the four per-experience background images in the homepage "Voyage" stage with one scroll-scrubbed video, landing on user-configured timestamps at each chapter boundary.

**Architecture:** A single `<video>` layer sits behind the existing GSAP ScrollTrigger pin. Per chapter segment, the timeline tweens `video.currentTime` from the previous chapter's timestamp to the next with `power2.inOut`, so the video is exactly on each configured timestamp when the chapter copy crossfades. A small pure helper clamps the configured times into `[0, duration]` and falls back to evenly spaced times if the config length mismatches the chapter count.

**Tech Stack:** Next.js 16 (App Router), React 19, GSAP + ScrollTrigger via `@/components/motion/gsap`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-13-voyage-video-scrub-design.md`

## Global Constraints

- GSAP must come from the project wrapper `@/components/motion/gsap` (`gsap`, `useGSAP`), not a bare `gsap` import.
- The repo lint rule `react-hooks/set-state-in-effect` fires on `setState` inside effects — use refs and event listeners instead of state for video readiness.
- Type check command: `npx next typegen && npx tsc --noEmit` (typegen first — see `docs/testing-guide.md`).
- Test command: `npx vitest run`. Lint: `npm run lint`.
- Commit on the current branch `admin-boardui`, matching how prior work landed.
- Video element requirements: `muted playsInline preload="auto" disablePictureInPicture`, `aria-hidden`, decorative (empty alt equivalent — no captions needed).

## Review Focus

- **Metadata not loaded when the timeline builds:** `video.duration` is `NaN` until `loadedmetadata`. Times resolve against a 30s fallback (the known asset duration) at build time; the initial `currentTime` is set in a `loadedmetadata` listener. If the real asset is shorter than a configured timestamp, behavior degrades gracefully (clamped seek) rather than breaking.
- **Reduced-motion users still download the video:** the animated stage is CSS-hidden under `prefers-reduced-motion`, but the `<video preload="auto">` remains in the DOM and may fetch. Accepted for now (asset re-encode is a known follow-up); flagged so it is a conscious trade-off, not an accident.
- **Video fails to load entirely:** the pin/timeline must still be created from the fallback times so the page scrolls normally with a blank background.
- **`jumpTo` chapter buttons:** scroll targets (`CHAPTER_STOPS`) are unchanged and must still land on the right chapter with the video at that chapter's timestamp.
- **Config length mismatch:** `VIDEO_CHAPTER_TIMES` with other than 4 entries must fall back to evenly spaced times, not crash or misalign chapters.

---

### Task 1: Move the video asset into `public/`

**Files:**
- Move: `cruise-animation.mp4` → `public/videos/cruise-animation.mp4`

**Interfaces:**
- Consumes: nothing.
- Produces: the URL path `/videos/cruise-animation.mp4` served by Next.js, consumed by Task 3.

- [ ] **Step 1: Move the file**

```bash
mkdir -p public/videos && mv cruise-animation.mp4 public/videos/
```

(The file is untracked, so a plain `mv`; no `git mv` needed.)

- [ ] **Step 2: Verify**

Run: `ls -la public/videos/`
Expected: `cruise-animation.mp4` listed (~37 MB).

- [ ] **Step 3: Commit**

```bash
git add public/videos/cruise-animation.mp4
git commit -m "chore: move cruise-animation.mp4 into public/videos"
```

### Task 2: Chapter-time resolver helper (TDD)

**Files:**
- Create: `src/lib/voyage-video.ts`
- Test: `src/lib/voyage-video.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `export function resolveChapterTimes(configured: readonly number[], count: number, duration: number): number[]` — returns exactly `count` timestamps in `[0, duration]`: the clamped `configured` values when `configured.length === count`, otherwise `count` evenly spaced times across `[0, duration]`. Consumed by Task 3.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { resolveChapterTimes } from "./voyage-video";

describe("resolveChapterTimes", () => {
  it("returns the configured times clamped into [0, duration]", () => {
    expect(resolveChapterTimes([-2, 8, 16, 99], 4, 30)).toEqual([0, 8, 16, 30]);
  });

  it("returns evenly spaced times when the config length mismatches count", () => {
    expect(resolveChapterTimes([5], 4, 30)).toEqual([0, 10, 20, 30]);
  });

  it("returns a single zero for a single chapter", () => {
    expect(resolveChapterTimes([12], 1, 30)).toEqual([0]);
  });

  it("handles a zero duration without NaN", () => {
    expect(resolveChapterTimes([8, 16, 24, 30], 4, 0)).toEqual([0, 0, 0, 0]);
  });
});
```

(The even-spacing formula is `duration * (i / (count - 1))` for `count > 1`; a single chapter is always time `0`. Clamp each configured value with `Math.min(Math.max(t, 0), duration)`.)

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/voyage-video.test.ts`
Expected: FAIL — cannot find module `./voyage-video`.

- [ ] **Step 3: Implement `resolveChapterTimes` in `src/lib/voyage-video.ts`**

Export only the one function above. Treat non-positive `duration` as `0` (all times become `0`, never `NaN`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/voyage-video.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/voyage-video.ts src/lib/voyage-video.test.ts
git commit -m "feat: add resolveChapterTimes helper for voyage video scrubbing"
```

### Task 3: Video background in the Voyage stage

**Files:**
- Modify: `src/components/home/Voyage.tsx`

**Interfaces:**
- Consumes: `resolveChapterTimes` from `@/lib/voyage-video` (Task 2); asset path `/videos/cruise-animation.mp4` (Task 1).
- Produces: no new exports. User-editable constant `VIDEO_CHAPTER_TIMES` at the top of `Voyage.tsx`.

- [ ] **Step 1: Replace the image layers with the video element**

In `src/components/home/Voyage.tsx`:

1. Add next to `CHAPTER_STOPS`:

```ts
// Video timestamp (seconds) at which each chapter is on screen. Edit these.
const VIDEO_CHAPTER_TIMES = [0, 8, 16, 24] as const;
// Known asset duration; used to resolve chapter times before metadata loads.
const VIDEO_FALLBACK_DURATION = 30;
```

2. Add `const videoRef = useRef<HTMLVideoElement>(null);` alongside the other refs.

3. Replace the `{experiences.map(...)}` block of `[data-chapter-media]` `<div>`/`<Image>` layers with one video:

```tsx
<video
  ref={videoRef}
  src="/videos/cruise-animation.mp4"
  muted
  playsInline
  preload="auto"
  disablePictureInPicture
  aria-hidden="true"
  tabIndex={-1}
  className="absolute inset-0 h-full w-full object-cover"
/>
```

Keep the `VIGNETTE` overlay div exactly as-is after it. The reduced-motion block below (static panels with `<Image>`) is untouched, so the `Image` import stays.

- [ ] **Step 2: Rewire the timeline to scrub `currentTime`**

In the `useGSAP` callback (inside the existing `mm.add("(prefers-reduced-motion: no-preference)", ...)`):

1. Remove the `media` array, both `gsap.set(media...)` lines, and the per-chapter `media` crossfade tweens (the `.to(media[i - 1], ...)` / `.to(media[i], ...)` pair in the loop). Chapter-copy tweens stay.
2. Before the timeline is created:

```ts
const video = videoRef.current;
if (!video) return;
const chapterTimes = resolveChapterTimes(
  VIDEO_CHAPTER_TIMES,
  count,
  Number.isFinite(video.duration) && video.duration > 0 ? video.duration : VIDEO_FALLBACK_DURATION,
);
video.addEventListener("loadedmetadata", () => {
  video.currentTime = chapterTimes[0];
}, { once: true });
```

3. In the `for (let i = 1; i < count; i += 1)` loop, add one tween per segment:

```ts
timeline.fromTo(
  video,
  { currentTime: chapterTimes[i - 1] },
  { currentTime: chapterTimes[i], duration: 1, ease: "power2.inOut" },
  i - 1,
);
```

Each tween spans timeline position `i - 1` to `i` (exactly chapter `i - 1`'s scroll segment) and lands on `chapterTimes[i]` at the boundary where that chapter's copy crossfades in. The trailing `timeline.to({}, { duration: 0.8 })` stays.

- [ ] **Step 3: Run checks**

Run: `npm run lint && npx next typegen && npx tsc --noEmit && npx vitest run`
Expected: lint exit 0, tsc exit 0, all tests pass.

- [ ] **Step 4: Runtime-verify in the dev server**

The dev server is running at `http://localhost:3000` (hot-reloads this directory). Using Playwright:

1. Load `/`, scroll into `#voyage` and through all four chapters (the stage pins for `3 × 100vh`).
2. Assert `document.querySelector("#voyage video").currentTime` advances with scroll and is ~`8`/~`16`/~`24` (within ±0.6s) when chapters 2/3/4 are active.
3. Assert chapter copy crossfades still occur (the active `[data-chapter]` becomes visible).
4. Assert no console errors. Take one screenshot mid-stage for the report.

- [ ] **Step 5: Commit**

```bash
git add src/components/home/Voyage.tsx
git commit -m "feat: scroll-scrubbed cruise video background in Voyage stage"
```
