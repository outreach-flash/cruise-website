"use client";

import Lenis from "lenis";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { gsap, prefersReducedMotion, ScrollTrigger } from "./gsap";

const LenisContext = createContext<Lenis | null>(null);

/**
 * Smooth scrolling (Lenis) driven by the GSAP ticker so ScrollTrigger stays in sync.
 * Disabled entirely when the user prefers reduced motion — native scrolling takes over.
 * The provider never changes the React tree shape, so toggling it does not remount pages.
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
  const [lenis, setLenis] = useState<Lenis | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let instance: Lenis | null = null;
    const tick = (time: number) => instance?.raf(time * 1000);

    const start = () => {
      if (instance || mq.matches) return;
      instance = new Lenis({ lerp: 0.1, smoothWheel: true, autoRaf: false });
      instance.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      setLenis(instance);
    };
    const stop = () => {
      if (!instance) return;
      gsap.ticker.remove(tick);
      instance.destroy();
      instance = null;
      setLenis(null);
    };
    const onChange = () => (mq.matches ? stop() : start());

    start();
    mq.addEventListener("change", onChange);
    return () => {
      mq.removeEventListener("change", onChange);
      stop();
    };
  }, []);

  return <LenisContext value={lenis}>{children}</LenisContext>;
}

export function useLenis(): Lenis | null {
  return useContext(LenisContext);
}

type ScrollTarget = string | HTMLElement | number;

/** Smooth-scroll to a selector, element or y-offset (falls back to native scrolling). */
export function useScrollTo() {
  const lenis = useLenis();
  return useCallback(
    (target: ScrollTarget, options: { offset?: number; duration?: number } = {}) => {
      if (lenis) {
        lenis.scrollTo(target, { offset: options.offset ?? 0, duration: options.duration ?? 1.35 });
        return;
      }
      const behavior: ScrollBehavior = prefersReducedMotion() ? "auto" : "smooth";
      if (typeof target === "number") {
        window.scrollTo({ top: target, behavior });
        return;
      }
      const element = typeof target === "string" ? document.querySelector(target) : target;
      element?.scrollIntoView({ behavior, block: "start" });
    },
    [lenis],
  );
}
