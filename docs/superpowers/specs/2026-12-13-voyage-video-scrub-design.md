# Voyage scroll-driven video background — design

Date: 2026-12-13
Status: proposed (pending approval)

## Intent and why

The "A day in four chapters" stage on the homepage currently crossfades between
four still images as the user scrolls. Replace those stills with one continuous
video (`cruise-animation.mp4`) whose playback position is scrubbed by scroll,
so the stage feels like a single living scene rather than a slideshow. The user
hand-writes, in code, the video timestamp each chapter lands on.

## Goals

- One `<video>` background in the animated, pinned stage, replacing the four
  stacked `<Image>` layers.
- Scroll scrubs the video forward; at each chapter change the video is exactly
  at a configured timestamp.
- The user edits a single array of 4 numbers to set those timestamps.
- Chapter copy crossfades, side rail, `jumpTo` buttons, pinning, and scrub
  behavior are unchanged.

## Non-goals

- Re-encoding or optimizing the video file (deferred — see Constraints).
- Changing the reduced-motion fallback (keeps today's four static panels).
- Mobile-specific behavior (same scrubbed video; 720p is fine on phones).
- Audio playback (video stays muted).

## Anti-goals

- Any drift between the video position and the configured timestamp at a
  chapter boundary (inertia/lerp approaches were rejected for this reason).

## Constraints

- The video is H.264 720p, 30.04s. It was re-encoded for scrubbing (see
  Approaches): 12.0 MB, keyframe every 12 frames (~0.5 s), no B-frames, audio
  stripped, faststart moov. `public/videos/cruise-animation.mp4`.
- The video must not be replaced with a long-GOP encode: dense keyframes are
  what make seek-based correction cheap; the play-chase mechanism itself is
  what makes motion present at all (see Approaches).
- `currentTime` must not be set before metadata is available; timestamps are
  clamped to `video.duration` as a safety net.

## Approaches considered

- **A. Tween `currentTime` inside the existing GSAP timeline (tried, rejected).**
  One `fromTo` per chapter segment, spanning exactly that segment in timeline
  time. The control signal was exact — verified 0.00 s drift at every chapter
  boundary — but the picture never moved: setting `currentTime` during
  continuous scroll makes Chrome coalesce pending seeks, so zero intermediate
  frames are presented (measured: 0 frames presented across 8 s of scrubbed
  video time, even after re-encoding with 0.5 s keyframe spacing). The video
  visibly "jumped" between timestamps.
- **B. `onUpdate` mapping.** Same seek mechanism as A, so same presentation
  failure. Rejected.
- **C. rAF lerp follow.** Dreamy inertia but drifts off exact timestamps and
  runs a permanent `requestAnimationFrame` loop. Rejected.
- **Chosen: play-chase.** Scroll progress maps linearly to a target time per
  segment (`chapterTargetTime` in `src/lib/voyage-video.ts`, pegged past the
  final boundary). A `gsap.ticker` controller compares the video's position to
  the target: when behind, the video actually **plays** (playbackRate 1–5×,
  scaled by distance — this is the easing), pausing and snapping exactly onto
  the target on arrival; when ahead (scrolled up), it pauses and seeks back.
  Real playback presents every frame (~24 fps) while scrolling; at rest the
  snap pins the configured timestamp. Verified: 128 distinct frames presented
  across a 3.5 s scroll spanning one full segment, landing frame-exact on the
  chapter timestamp.

## Design (approach A)

In `src/components/home/Voyage.tsx`:

1. Replace the four `[data-chapter-media]` `<Image>` layers with one
   `<video>`: `muted playsInline preload="auto" disablePictureInPicture`,
   `object-cover`, `aria-hidden`, `src="/videos/cruise-animation.mp4"`.
2. Add the user-editable config:

   ```ts
   // Video timestamp (seconds) at which each chapter is on screen. Edit these.
   const VIDEO_CHAPTER_TIMES = [0, 8, 16, 24];
   ```

3. In the `useGSAP` timeline: on `loadedmetadata`, set
   `video.currentTime = VIDEO_CHAPTER_TIMES[0]` (clamped to duration). For each
   segment `i = 1..count-1`, add
   `timeline.fromTo(video, { currentTime: times[i-1] }, { currentTime: clampedTimes[i], duration: 1, ease: "power2.inOut" }, i - 1)`
   so each tween spans exactly the scroll segment for chapter `i-1` and lands
   on `times[i]` at the chapter boundary where the copy crossfades.
4. Remove the `media` array and its `gsap.set`/crossfade tweens. Chapter-copy
   tweens, `CHAPTER_STOPS`, `jumpTo`, rail, and counter are untouched.
5. Reduced-motion block: unchanged (still renders the four static panels with
   images).

Feel: because each segment tween eases `power2.inOut`, the video appears to
play as you scroll, decelerating into each chapter change and accelerating
out of it. The user tunes feel by changing eases or timestamps.

## Left to the builder

- Exact Tailwind classes for the `<video>` element to match the previous
  layers (full-bleed, `object-cover`; per-image `objectPosition` no longer
  applies and is dropped).
- Guarding against `VIDEO_CHAPTER_TIMES.length !== count` (fall back to
  evenly spaced times, or clamp with a dev-time warning).
- Verifying in the dev server: video scrubs with scroll, lands on each
  timestamp at chapter boundaries, chapter copy still crossfades, reduced-
  motion panels unchanged.
