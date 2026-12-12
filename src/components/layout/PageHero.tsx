import Image from "next/image";
import type { ReactNode } from "react";
import type { ImageAsset } from "@/content/types";
import { Section } from "./Section";

interface PageHeroProps {
  image: ImageAsset;
  eyebrow: string;
  headline: [string, string];
  intro?: string;
  /** Rendered in the hairline bar at the bottom of the screen */
  footer?: ReactNode;
  children?: ReactNode;
  id?: string;
}

/** Dark, photographic, full-viewport opening screen shared by inner pages. */
export function PageHero({ image, eyebrow, headline, intro, footer, children, id }: PageHeroProps) {
  return (
    <Section id={id} className="isolate bg-ink-950 text-white" aria-labelledby={id ? `${id}-title` : undefined}>
      <Image
        src={image.src}
        alt=""
        fill
        loading="eager"
        fetchPriority="high"
        sizes="100vw"
        className="-z-20 object-cover"
        style={{ objectPosition: image.position }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(6,24,34,.84)_0%,rgba(6,24,34,.42)_50%,rgba(6,24,34,.1)_78%),linear-gradient(0deg,rgba(6,24,34,.7),transparent_45%,rgba(6,24,34,.3))] max-md:bg-[linear-gradient(0deg,rgba(6,24,34,.88),rgba(6,24,34,.2)_75%),linear-gradient(90deg,rgba(6,24,34,.4),transparent)]"
      />

      <div className="absolute inset-x-[var(--pad)] bottom-[clamp(84px,15dvh,160px)] max-w-[1100px]">
        <p data-reveal className="eyebrow mb-[clamp(14px,3dvh,30px)] max-md:text-[9px]">
          {eyebrow}
        </p>
        <h1
          id={id ? `${id}-title` : undefined}
          className="display-heading mb-[clamp(16px,3.5dvh,36px)] text-[clamp(60px,min(8.4vw,14dvh),136px)] max-md:text-[clamp(50px,min(16vw,9.5dvh),84px)]"
        >
          {headline[0]}
          <br />
          <em>{headline[1]}</em>
        </h1>
        {intro && (
          <p className="m-0 max-w-[480px] text-[17px] leading-[1.6] max-md:text-[15px] md:ml-[25%] max-[1100px]:md:ml-[12%]">
            {intro}
          </p>
        )}
        {children}
      </div>

      {footer && (
        <div className="absolute inset-x-[var(--pad)] bottom-7 flex items-center justify-between gap-4 border-t border-white/35 pt-[18px] text-[8px] uppercase tracking-[0.18em] max-md:bottom-5 max-md:text-[7px]">
          {footer}
        </div>
      )}
    </Section>
  );
}
