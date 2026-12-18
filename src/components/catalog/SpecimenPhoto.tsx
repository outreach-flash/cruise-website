"use client";

import Image from "next/image";
import { useState } from "react";
import type { ImageAsset } from "@/content/types";
import { isMediaSrc } from "@/lib/media";

/** The card's photo plate; if the image fails it swaps to an engraved-sea fallback graphic. */
export function SpecimenPhoto({ image, sizes }: { image: ImageAsset; sizes: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <svg viewBox="0 0 160 120" role="img" aria-label={image.alt} className="absolute inset-0 h-full w-full bg-paper-blue text-ink-700">
        <g fill="none" stroke="currentColor" strokeWidth="0.8" strokeLinecap="round" opacity="0.55">
          <circle cx="112" cy="44" r="12" />
          <path d="M20 66h120" />
          {[76, 86, 96, 106].map((y) => (
            <path key={y} d={`M14 ${y}q9-5 18 0t18 0t18 0t18 0t18 0t18 0t18 0`} />
          ))}
        </g>
      </svg>
    );
  }
  return (
    <Image
      src={image.src}
      unoptimized={isMediaSrc(image.src)}
      alt={image.alt}
      fill
      sizes={sizes}
      onError={() => setFailed(true)}
      className="object-cover transition-transform duration-700 ease-waterline motion-safe:group-hover:scale-[1.04] motion-safe:group-focus-visible:scale-[1.04]"
      style={{ objectPosition: image.position }}
    />
  );
}
