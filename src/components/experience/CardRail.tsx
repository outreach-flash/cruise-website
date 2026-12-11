"use client";

import clsx from "clsx";
import { Children, useRef, useState, type ReactNode } from "react";
import { prefersReducedMotion } from "@/components/motion/gsap";

/**
 * Grid on tablet/desktop; a horizontal swipe carousel on mobile so a set of
 * cards still fits inside one viewport-height section.
 */
export function CardRail({ children, label, className }: { children: ReactNode; label: string; className?: string }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const items = Children.toArray(children);

  const onScroll = () => {
    const track = trackRef.current;
    const first = track?.firstElementChild as HTMLElement | null;
    if (!track || !first) return;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    setActive(Math.min(items.length - 1, Math.round(track.scrollLeft / (first.offsetWidth + gap))));
  };

  const go = (index: number) => {
    const track = trackRef.current;
    const target = track?.children[index] as HTMLElement | undefined;
    if (!track || !target) return;
    const offset = target.getBoundingClientRect().left - track.getBoundingClientRect().left;
    track.scrollBy({ left: offset - parseFloat(getComputedStyle(track).paddingLeft), behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={trackRef}
        role="region"
        aria-label={label}
        onScroll={onScroll}
        className={clsx(
          "no-scrollbar -mx-[var(--pad)] flex min-h-0 flex-1 snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-[var(--pad)] scroll-px-[var(--pad)]",
          "md:mx-0 md:grid md:gap-x-6 md:gap-y-[clamp(20px,4dvh,48px)] md:overflow-visible md:px-0 lg:gap-x-8",
          className,
        )}
      >
        {items.map((child, index) => (
          <div key={index} className="flex min-h-0 w-[84%] shrink-0 snap-start md:w-auto">
            {child}
          </div>
        ))}
      </div>

      {items.length > 1 && (
        <div className="mt-3 flex items-center justify-between md:hidden">
          <div className="flex gap-1">
            {items.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => go(index)}
                aria-label={`Show card ${index + 1} of ${items.length}`}
                aria-current={active === index}
                className="group flex size-8 items-center justify-center"
              >
                <span className="block h-px w-5 bg-ink-700/40 transition-colors group-aria-[current=true]:bg-ink-950" />
              </button>
            ))}
          </div>
          <p className="micro m-0 text-ink-700" aria-live="polite">
            {String(active + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}
          </p>
        </div>
      )}
    </div>
  );
}
