"use client";

import clsx from "clsx";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { ScrollTrigger as ScrollTriggerType } from "gsap/ScrollTrigger";
import { gsap, useGSAP } from "@/components/motion/gsap";
import Link from "next/link";
import { useScrollTo } from "@/components/motion/SmoothScroll";
import type { CatalogEntry } from "@/lib/catalog";
import { resolveChapterTimes, chapterTargetTime } from "@/lib/voyage-video";

const CHAPTER_STOPS = [0.08, 0.4, 0.62, 0.88];
// Video timestamp (seconds) at which each chapter is on screen. Edit these.
const VIDEO_CHAPTER_TIMES = [2, 9, 15, 20] as const;
// Known asset duration; used to resolve chapter times before metadata loads.
const VIDEO_FALLBACK_DURATION = 30;
// In-code toggle: true = scroll-driven video background; false = the previous
// per-experience images crossfading at each chapter boundary.
const USE_VIDEO_BACKGROUND = true;
// Video is lazy-loaded when the stage approaches the viewport; the mobile
// variant matches the max-md breakpoint.
const VIDEO_SRC = "/videos/cruise-animation.mp4";
const VIDEO_SRC_MOBILE = "/videos/cruise-animation-mobile.mp4";
const VIDEO_POSTER = "/videos/cruise-animation-poster.jpg";
const VIGNETTE =
  "bg-[linear-gradient(90deg,rgba(6,22,30,.88),rgba(6,22,30,.44)_44%,rgba(6,22,30,.06)_75%),linear-gradient(0deg,rgba(6,22,30,.68),transparent_42%,rgba(6,22,30,.36))] max-md:bg-[linear-gradient(0deg,rgba(6,22,30,.9)_0%,rgba(6,22,30,.4)_62%,rgba(6,22,30,.25))]";

/**
 * "A day in four chapters". The stage is exactly one viewport and is pinned while
 * scrolling steps through the chapters (replaces the old 430vh wrapper).
 * Background switches between a scroll-driven video and per-experience images
 * via USE_VIDEO_BACKGROUND. Reduced motion: four static full-viewport panels.
 */
export function Voyage({ entries }: { entries: CatalogEntry[] }) {
  const experiences = entries.map((entry) => entry.experience);
  const count = experiences.length;
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const trigger = useRef<ScrollTriggerType | null>(null);
  const [active, setActive] = useState(0);
  const scrollTo = useScrollTo();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const chapters = USE_VIDEO_BACKGROUND ? [] : gsap.utils.toArray<HTMLElement>("[data-chapter]", stage.current);

        if (chapters.length > 0) {
          gsap.set(chapters[0], { autoAlpha: 1, y: 0 });
          gsap.set(chapters.slice(1), { autoAlpha: 0, y: 30 });
        }

        const video = USE_VIDEO_BACKGROUND ? videoRef.current : null;
        if (USE_VIDEO_BACKGROUND && video === null) return;

        let chapterTimes: number[] = [];
        let metadataReady = false;
        if (video) {
          chapterTimes = resolveChapterTimes(
            VIDEO_CHAPTER_TIMES,
            count,
            Number.isFinite(video.duration) && video.duration > 0 ? video.duration : VIDEO_FALLBACK_DURATION,
          );
          metadataReady = video.readyState >= 1;
          if (metadataReady) {
            video.currentTime = chapterTimes[0];
          } else {
            video.addEventListener(
              "loadedmetadata",
              () => {
                metadataReady = true;
                video.currentTime = chapterTimes[0];
              },
              { once: true },
            );
          }
        }

        const media = video ? [] : gsap.utils.toArray<HTMLElement>("[data-chapter-media]", stage.current);
        if (media.length > 0) {
          gsap.set(media[0], { opacity: 1, scale: 1.03 });
          gsap.set(media.slice(1), { opacity: 0, scale: 1.08 });
        }

        const scroll = { progress: 0 };
        const timeline = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: stage.current,
            pin: true,
            start: "top top",
            end: () => `+=${window.innerHeight * (count - 1)}`,
            scrub: 0.55,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              scroll.progress = self.progress;
              setActive(Math.min(count - 1, Math.floor(self.progress * count)));
            },
          },
        });
        for (let i = 1; i < count; i += 1) {
          if (media.length > 0) {
            timeline
              .to(media[i - 1], { opacity: 0, scale: 1.015, duration: 0.8 }, i)
              .to(media[i], { opacity: 1, scale: 1.025, duration: 0.8 }, i);
          }
          if (chapters.length > 0) {
            timeline
              .to(chapters[i - 1], { autoAlpha: 0, y: -28, duration: 0.28 }, i)
              .to(chapters[i], { autoAlpha: 1, y: 0, duration: 0.32 }, i + 0.22);
          } else {
            // Ghost tweens keep the scrub timeline at the same duration so
            // scroll progress maps to the same chapter boundaries in video mode.
            timeline.to({}, { duration: 0.28 }, i).to({}, { duration: 0.32 }, i + 0.22);
          }
        }
        timeline.to({}, { duration: 0.8 });
        trigger.current = timeline.scrollTrigger ?? null;

        // Play-chase: scroll position sets a target time and the video plays
        // forward to reach it, easing via playbackRate and snapping on arrival.
        // (Setting currentTime directly during scrub never presents mid-seek.)
        let drive: (() => void) | null = null;
        if (video) {
          drive = () => {
            if (!metadataReady) return;
            const target = chapterTargetTime(chapterTimes, count, scroll.progress * timeline.duration());
            const diff = target - video.currentTime;
            if (diff > 0.05) {
              const rate = Math.min(5, Math.max(1, diff * 4));
              if (video.playbackRate !== rate) video.playbackRate = rate;
              if (video.paused) void video.play();
              if (target - video.currentTime <= rate / 24 + 0.005) {
                video.pause();
                video.currentTime = target;
              }
            } else if (diff < -0.05) {
              video.pause();
              if (!video.seeking) video.currentTime = target;
            } else if (!video.paused) {
              video.pause();
              video.currentTime = target;
            }
          };
          gsap.ticker.add(drive);
        }

        return () => {
          if (drive) gsap.ticker.remove(drive);
          trigger.current = null;
        };
      });
    },
    { scope: root },
  );

  // Defer the video fetch until the stage is one viewport away, so slow
  // connections spend their bandwidth on the hero and fonts first.
  useEffect(() => {
    if (!USE_VIDEO_BACKGROUND) return;
    const video = videoRef.current;
    const stageEl = stage.current;
    if (!video || !stageEl) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        if (video.src) return;
        video.src = window.matchMedia("(max-width: 768px)").matches ? VIDEO_SRC_MOBILE : VIDEO_SRC;
        video.load();
      },
      { rootMargin: "50%" },
    );
    observer.observe(stageEl);
    return () => observer.disconnect();
  }, []);

  const jumpTo = (index: number) => {
    const st = trigger.current;
    if (!st) return;
    scrollTo(st.start + (st.end - st.start) * (count === CHAPTER_STOPS.length ? CHAPTER_STOPS[index] : (index + 0.5) / count), { duration: 1.1 });
  };

  return (
    <section ref={root} id="voyage" aria-label="A day in four chapters" className="relative bg-ink-950 text-white">
      {/* Animated, pinned stage */}
      <div ref={stage} className="relative h-dvh overflow-hidden motion-reduce:hidden">
        <div className="absolute inset-0" aria-hidden="true">
          {USE_VIDEO_BACKGROUND ? (
            <video
              ref={videoRef}
              muted
              playsInline
              preload="none"
              poster={VIDEO_POSTER}
              disablePictureInPicture
              tabIndex={-1}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            experiences.map((experience, index) => (
              <div key={experience.slug} data-chapter-media className={clsx("absolute inset-0", index > 0 && "opacity-0")}>
                <Image
                  src={experience.image.src}
                  alt=""
                  fill
                  sizes="100vw"
                  className="object-cover max-md:object-[60%_center]"
                  style={{ objectPosition: experience.image.position }}
                />
              </div>
            ))
          )}
          {!USE_VIDEO_BACKGROUND && <div className={clsx("absolute inset-0", VIGNETTE)} />}
        </div>

        <div className="absolute inset-x-[var(--pad)] top-[calc(var(--header-h)+18px)] z-[3] flex justify-between border-t border-white/30 pt-3.5 text-[8px] uppercase tracking-[0.17em] max-md:text-[7px]">
          <span>The Waterline Journal · No. 01</span>
          <span className="max-md:hidden">A day in four chapters</span>
        </div>

        {!USE_VIDEO_BACKGROUND && (
          <div className="absolute left-[var(--pad)] top-1/2 z-[2] grid w-[min(590px,55vw)] -translate-y-[42%] max-md:inset-x-[var(--pad)] max-md:bottom-[90px] max-md:top-auto max-md:w-auto max-md:translate-y-0">
            {experiences.map((experience, index) => (
              <article
                key={experience.slug}
                data-chapter
                inert={active !== index}
                className={clsx("col-start-1 row-start-1", index > 0 && "invisible opacity-0")}
              >
                <ChapterCopy experience={experience} href={entries[index].href} />
              </article>
            ))}
          </div>
        )}

        <div
          className="absolute right-[var(--pad)] top-1/2 z-[4] flex -translate-y-1/2 flex-col max-md:hidden"
          role="group"
          aria-label="Voyage chapters"
        >
          {experiences.map((experience, index) => (
            <button
              key={experience.slug}
              type="button"
              aria-pressed={active === index}
              aria-label={`Go to ${experience.tripType.toLowerCase()} chapter`}
              onClick={() => jumpTo(index)}
              className="group grid min-h-[66px] w-[140px] grid-cols-[22px_36px_1fr] items-center gap-2 py-2 text-left text-[9px] text-white/55 transition-colors hover:text-white aria-pressed:text-white"
            >
              <span className="text-[8px]">{experience.index}</span>
              <i className="h-px origin-left scale-x-[.45] bg-current transition-transform duration-300 group-aria-pressed:scale-x-100" />
              <b className="font-normal">{experience.shortName}</b>
            </button>
          ))}
        </div>

        <div
          className="absolute bottom-[34px] right-[var(--pad)] flex items-center gap-3 text-[10px] tracking-[0.12em] max-md:bottom-[26px] max-md:left-[var(--pad)] max-md:right-auto"
          aria-hidden="true"
        >
          <span className="font-display text-[24px]">{String(active + 1).padStart(2, "0")}</span>
          <i className="h-px w-[60px] bg-white/45 max-md:w-[45px]" />
          04
        </div>
      </div>

      {/* Reduced motion: four static viewport panels */}
      <div className="hidden motion-reduce:block">
        {experiences.map((experience, index) => (
          <div key={experience.slug} className="screen-section isolate flex flex-col justify-end section-pad pb-[12dvh]">
            <Image
              src={experience.image.src}
              alt=""
              fill
              sizes="100vw"
              className="-z-20 object-cover"
              style={{ objectPosition: experience.image.position }}
            />
            <div className={clsx("absolute inset-0 -z-10", VIGNETTE)} aria-hidden="true" />
            <div className="max-w-[590px]">
              <ChapterCopy experience={experience} href={entries[index].href} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ChapterCopy({ experience, href }: { experience: CatalogEntry["experience"]; href: string }) {
  return (
    <>
      <p className="mb-[clamp(12px,2.8dvh,26px)] text-[13px] tracking-[0.1em] max-md:text-[11px]">
        {experience.time} <span className="text-[9px] uppercase tracking-[0.17em]">· {experience.title} · {experience.tripType}</span>
      </p>
      <h2 className="display-heading mb-[clamp(14px,3.2dvh,30px)] text-[clamp(56px,min(7.2vw,12.5dvh),116px)] max-md:text-[clamp(46px,min(15vw,8dvh),62px)]">
        {experience.chapter.headline[0]}
        <br />
        <em>{experience.chapter.headline[1]}</em>
      </h2>
      <p className="mb-[clamp(10px,2.6dvh,24px)] max-w-[400px] text-[16px] leading-[1.65] max-md:max-w-[340px] max-md:text-[14px]">
        {experience.chapter.copy}
      </p>
      <Link href={href} className="text-link text-white hover:text-brass max-md:text-[11px]">
        {experience.chapter.cta} <span aria-hidden="true">→</span>
      </Link>
    </>
  );
}
