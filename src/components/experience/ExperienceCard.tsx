import clsx from "clsx";
import Image from "next/image";
import Link from "next/link";
import type { ImageAsset } from "@/content/types";
import { isMediaSrc } from "@/lib/media";

export interface ExperienceCardProps {
  href: string;
  image: ImageAsset;
  title: string;
  /** Shown under the title, e.g. the trip type */
  subtitle?: string;
  meta: string;
  description: string;
  price: { label: string; value: string; suffix?: string };
  cta: string;
  index?: string;
  time?: string;
  sizes?: string;
  className?: string;
}

/**
 * The whole card is one link (PRD §2: no dead ends). The photo flexes to fill
 * whatever height the full-viewport section leaves, so a row of cards always fits.
 */
export function ExperienceCard({
  href,
  subtitle,
  image,
  title,
  meta,
  description,
  price,
  cta,
  index,
  time,
  sizes = "(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 85vw",
  className,
}: ExperienceCardProps) {
  return (
    <Link
      href={href}
      prefetch
      data-reveal
      className={clsx(
        "group relative flex h-full min-h-0 w-full min-w-0 flex-col border-t border-ink-950 pt-3.5 outline-offset-[7px]",
        className,
      )}
    >
      <div className="relative mb-[clamp(12px,2.6dvh,24px)] min-h-[110px] flex-1 overflow-hidden bg-ink-900 text-white">
        <Image
          src={image.src}
          unoptimized={isMediaSrc(image.src)}
          alt={image.alt}
          fill
          sizes={sizes}
          className="object-cover transition-transform duration-700 ease-waterline group-hover:scale-[1.035]"
          style={{ objectPosition: image.position }}
        />
        <div
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(5,20,28,.35),transparent_42%,rgba(5,20,28,.48))]"
          aria-hidden="true"
        />
        {index && <span className="micro absolute left-5 top-[19px] z-[1] text-[9px] tracking-[0.15em]">{index}</span>}
        {time && <span className="micro absolute right-5 top-[19px] z-[1] text-[9px] tracking-[0.15em]">{time}</span>}
      </div>

      <p className="micro mb-[clamp(6px,1.3dvh,12px)] tracking-[0.14em] text-ink-700">{meta}</p>
      <h3 className="mb-[clamp(6px,1.4dvh,14px)] font-display text-[clamp(32px,min(3.4vw,5.4dvh),54px)] font-normal leading-none tracking-[-0.025em]">
        {title}
      </h3>
      {subtitle && <p className="micro mb-[clamp(6px,1.3dvh,12px)] tracking-[0.14em] text-ink-700">{subtitle}</p>}
      <p className="mb-[clamp(10px,2.4dvh,24px)] line-clamp-3 max-w-[48ch] text-[13px] leading-relaxed text-ink-700 short:line-clamp-2 max-md:text-[14px]">
        {description}
      </p>

      <div className="mt-auto flex items-end justify-between gap-x-5 gap-y-2 border-t border-mist pt-[clamp(10px,1.8dvh,18px)] lg:max-xl:flex-col lg:max-xl:items-start">
        <p className="m-0 whitespace-nowrap font-display text-[clamp(22px,3.2dvh,28px)] leading-tight">
          <span className="mb-[5px] block font-body text-[8px] uppercase tracking-[0.13em] text-ink-700">{price.label}</span>
          {price.value} {price.suffix && <small className="font-body text-[9px]">{price.suffix}</small>}
        </p>
        <span className="inline-flex min-h-11 items-center justify-between gap-6 border-b border-current py-2.5 text-[12px] tracking-[0.03em] transition-[color,gap] duration-250 ease-waterline group-hover:gap-[34px] group-hover:text-copper-deep lg:max-xl:w-full">
          {cta} <span aria-hidden="true" className="text-[17px]">↗</span>
        </span>
      </div>
    </Link>
  );
}
