"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useLenis } from "@/components/motion/SmoothScroll";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The cabinet pop-over: a modal dialog over the current page, closed with Esc, backdrop, "← Back" or browser back. */
export function CatalogModal({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  const router = useRouter();
  const lenis = useLenis();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    lenis?.stop();
    return () => lenis?.start();
  }, [lenis]);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden"; // native scroll lock; Lenis is null under reduced motion
    panel.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        router.back();
        return;
      }
      if (event.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panel.current.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      root.style.overflow = overflow;
      previous?.focus({ preventScroll: true });
    };
  }, [router]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-[clamp(8px,3vw,40px)]">
      <div className="absolute inset-0 bg-ink-950/75 motion-safe:animate-[cabinet-fade_240ms_var(--ease-waterline)]" aria-hidden="true" onClick={() => router.back()} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        data-lenis-prevent
        className="relative max-h-full w-full max-w-[1320px] overflow-y-auto overscroll-contain bg-paper shadow-[0_30px_80px_-20px_rgba(5,20,28,.55)] outline-none section-pad py-[clamp(20px,4dvh,48px)] motion-safe:animate-[cabinet-rise_420ms_var(--ease-waterline)]"
      >
        <button type="button" onClick={() => router.back()} className="ghost-button mb-[clamp(12px,3dvh,32px)]">
          <span aria-hidden="true">←</span> Back
        </button>
        {children}
      </div>
    </div>
  );
}
