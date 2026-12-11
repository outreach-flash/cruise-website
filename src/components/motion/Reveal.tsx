"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "./gsap";

/**
 * Drop inside any section: fades/rises its `[data-reveal]` descendants the first
 * time the section scrolls into view. Renders nothing visible; no layout impact.
 */
export function Reveal({ start = "top 78%" }: { start?: string }) {
  const marker = useRef<HTMLSpanElement>(null);
  const played = useRef(false);

  useGSAP(() => {
    const section = marker.current?.parentElement;
    if (!section || played.current) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(section.querySelectorAll("[data-reveal]"), {
        y: 32,
        opacity: 0,
        duration: 0.9,
        stagger: 0.08,
        ease: "power3.out",
        scrollTrigger: {
          trigger: section,
          start,
          once: true,
          onEnter: () => {
            played.current = true;
          },
        },
      });
    });
  });

  return <span ref={marker} hidden />;
}
