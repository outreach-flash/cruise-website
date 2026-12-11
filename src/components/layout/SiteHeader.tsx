"use client";

import clsx from "clsx";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLenis } from "@/components/motion/SmoothScroll";
import { BrandMark } from "./BrandMark";
import { ScrollLink } from "./ScrollLink";

const navigation = [
  { href: "/#experiences", label: "Experiences" },
  { href: "/#voyage", label: "The voyage" },
  { href: "/about", label: "About us" },
  { href: "/contact", label: "Contact" },
];

/** Routes whose first screen is not a dark photograph get a solid header from the start. */
const SOLID_ROUTES = ["/experiences/"];

export function SiteHeader() {
  const pathname = usePathname();
  const lenis = useLenis();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const progressRef = useRef<HTMLSpanElement>(null);
  const solid = SOLID_ROUTES.some((route) => pathname.startsWith(route));

  useEffect(() => {
    const update = () => {
      setScrolled(window.scrollY > 40);
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${Math.min(1, window.scrollY / max)})`;
      }
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [pathname]);

  // Lock page scroll while the mobile menu is open; always release on hide/unmount.
  useLayoutEffect(() => {
    if (!menuOpen) return;
    document.documentElement.style.overflow = "hidden";
    lenis?.stop();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = "";
      lenis?.start();
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen, lenis]);

  const closeMenu = () => setMenuOpen(false);
  const compact = scrolled || solid;

  return (
    <>
      <div className="no-print pointer-events-none fixed inset-x-0 top-0 z-[90] h-0.5" aria-hidden="true">
        <span ref={progressRef} className="block h-full w-full origin-left scale-x-0 bg-brass" />
      </div>

      <header
        className={clsx(
          "site-header fixed inset-x-0 top-0 z-50 flex items-center justify-between section-pad text-white",
          "border-b border-white/25 transition-[background-color,height,color] duration-300",
          compact
            ? "h-[calc(var(--header-h)*0.82)] bg-ink-950/95 backdrop-blur-lg"
            : "h-[var(--header-h)] bg-transparent",
        )}
      >
        <ScrollLink
          href="/"
          className="flex min-h-11 items-center gap-3 text-[14px] font-semibold leading-tight tracking-[0.13em] max-md:gap-2 max-md:text-[11px]"
          aria-label="The Waterline, home"
          onClick={closeMenu}
        >
          <BrandMark />
          <span>
            THE WATERLINE
            <small className="mt-[5px] block text-[7px] font-normal tracking-[0.19em] max-md:text-[6px]">
              CRUISES · CASINOS · YACHTS
            </small>
          </span>
        </ScrollLink>

        <nav className="flex items-center gap-9 text-[12px] max-[1100px]:gap-5 max-md:hidden" aria-label="Main navigation">
          {navigation.map((item) => (
            <ScrollLink
              key={item.href}
              href={item.href}
              className="group relative py-3"
              aria-current={pathname === item.href ? "page" : undefined}
            >
              {item.label}
              <span className="absolute bottom-1.5 left-0 h-px w-full origin-right scale-x-0 bg-current transition-transform duration-250 group-hover:origin-left group-hover:scale-x-100 group-aria-[current=page]:scale-x-100" />
            </ScrollLink>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <ScrollLink
            href="/#experiences"
            className="inline-flex min-h-11 items-center border border-white/55 px-4 py-3 text-[12px] transition-colors hover:bg-white hover:text-ink-950 max-md:px-3 max-md:text-[10px]"
            onClick={closeMenu}
          >
            Plan your experience <span aria-hidden="true" className="ml-2 max-md:hidden">↗</span>
          </ScrollLink>
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center md:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="relative block h-3 w-6" aria-hidden="true">
              <span className={clsx("absolute left-0 h-px w-full bg-current transition-transform", menuOpen ? "top-1.5 rotate-45" : "top-0")} />
              <span className={clsx("absolute left-0 h-px w-full bg-current transition-transform", menuOpen ? "top-1.5 -rotate-45" : "top-3")} />
            </span>
          </button>
        </div>
      </header>

      <div
        id="mobile-menu"
        className={clsx(
          "fixed inset-0 z-40 flex flex-col justify-end bg-ink-950 px-[22px] pb-10 pt-header text-white transition-opacity duration-300 md:hidden",
          menuOpen ? "opacity-100" : "pointer-events-none invisible opacity-0",
        )}
        aria-hidden={!menuOpen}
      >
        <p className="eyebrow mb-6 text-white/60">Where would you like to go?</p>
        <nav aria-label="Mobile navigation" className="flex flex-col">
          {navigation.map((item) => (
            <ScrollLink
              key={item.href}
              href={item.href}
              tabIndex={menuOpen ? 0 : -1}
              className="border-t border-white/15 py-4 font-display text-[44px] leading-none tracking-[-0.03em]"
              onClick={closeMenu}
            >
              {item.label}
            </ScrollLink>
          ))}
        </nav>
      </div>
    </>
  );
}
