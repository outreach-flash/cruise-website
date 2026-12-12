"use client";

import Image from "next/image";
import { useRef } from "react";
import { Section } from "@/components/layout/Section";
import { ScrollLink } from "@/components/layout/ScrollLink";
import { gsap, useGSAP } from "@/components/motion/gsap";
import { images } from "@/content/images";

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const introPlayed = useRef(false);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Intro plays once; re-showing a page preserved by <Activity> should not replay it.
        if (!introPlayed.current) {
          introPlayed.current = true;
          gsap.from("[data-hero-line]", { y: 70, opacity: 0, duration: 1.25, stagger: 0.12, ease: "power3.out", delay: 0.15 });
          gsap.from("[data-hero-fade]", { y: 24, opacity: 0, duration: 0.9, stagger: 0.1, ease: "power2.out", delay: 0.65 });
        }
        gsap.to("[data-hero-media]", {
          yPercent: 10,
          scale: 1.05,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
        });
      });
    },
    { scope: root },
  );

  return (
    <Section ref={root} id="top" aria-labelledby="hero-title" className="isolate bg-ink-950 text-white">
      <div data-hero-media className="absolute inset-x-0 -top-[4%] -z-20 h-[110%]" aria-hidden="true">
        <Image
          src={images.yacht.src}
          alt=""
          fill
          loading="eager"
          fetchPriority="high"
          sizes="100vw"
          className="object-cover object-[center_52%] max-md:object-[63%_center]"
        />
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(6,24,34,.8)_0%,rgba(6,24,34,.37)_47%,rgba(6,24,34,.06)_72%),linear-gradient(0deg,rgba(6,24,34,.65),transparent_42%,rgba(6,24,34,.25))] max-md:bg-[linear-gradient(0deg,rgba(6,24,34,.82),rgba(6,24,34,.08)_70%),linear-gradient(90deg,rgba(6,24,34,.45),transparent)]"
      />

      <div
        aria-hidden="true"
        className="absolute right-[var(--pad)] top-[calc(var(--header-h)+48px)] text-right text-[9px] leading-[1.8] tracking-[0.18em] max-md:top-[calc(var(--header-h)+26px)] max-md:text-[8px] xshort:hidden"
      >
        41.3874° N
        <br />
        2.1686° E
      </div>

      <div className="absolute inset-x-[var(--pad)] bottom-[15dvh] max-w-[1100px]">
        <p data-hero-fade className="eyebrow mb-[clamp(16px,3.5dvh,30px)] max-md:text-[9px]">
          Where would you like to go?
        </p>
        <h1
          id="hero-title"
          className="display-heading mb-[clamp(20px,4.5dvh,42px)] max-w-[1050px] text-[clamp(64px,min(9.2vw,15dvh),148px)] max-md:text-[clamp(52px,min(19vw,10.5dvh),90px)] max-md:leading-[.91]"
        >
          <span data-hero-line className="block">
            Meet the city
          </span>
          <span data-hero-line className="block">
            at the <em>waterline.</em>
          </span>
        </h1>
        <div data-hero-fade className="ml-[25%] flex items-end gap-[70px] max-[1100px]:ml-[12%] max-md:ml-0 max-md:block">
          <p className="m-0 max-w-[450px] text-[17px] leading-[1.6] max-md:mb-[18px] max-md:max-w-[340px] max-md:text-[15px]">
            Private yachts, golden-hour sails, dinners on the water and after-dark discoveries—thoughtfully arranged in
            one place.
          </p>
          <ScrollLink href="/#experiences" className="text-link flex-none text-white hover:text-brass">
            Find your experience <span aria-hidden="true">↓</span>
          </ScrollLink>
        </div>
      </div>

      <div
        data-hero-fade
        className="absolute inset-x-[var(--pad)] bottom-7 flex items-center justify-between border-t border-white/35 pt-[18px] text-[8px] uppercase tracking-[0.18em] max-md:bottom-5 max-md:text-[7px]"
      >
        <span className="max-md:hidden">An imagined day, a real way to escape</span>
        <div className="flex items-center gap-3" aria-hidden="true">
          <span className="h-[22px] w-px origin-top animate-[scroll-pulse_2s_ease-in-out_infinite] bg-white" />
          Scroll to sail
        </div>
        <span>Barcelona · Spain</span>
      </div>
    </Section>
  );
}
