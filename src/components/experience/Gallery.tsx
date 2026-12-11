"use client";

import clsx from "clsx";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/components/motion/gsap";
import { useLenis } from "@/components/motion/SmoothScroll";
import type { ImageAsset } from "@/content/types";

/**
 * PRD §3: desktop shows one large photo, two thumbnails and "View all photos";
 * mobile is a swipeable gallery with a photo count and previous / next controls.
 */
export function Gallery({ images, title }: { images: ImageAsset[]; title: string }) {
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const lenis = useLenis();
  const thumbs = images.slice(1, 3);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (lightbox !== null && !dialog.open) {
      dialog.showModal();
      lenis?.stop();
      dialog.querySelector(`[data-photo="${lightbox}"]`)?.scrollIntoView({ block: "start" });
    }
    if (lightbox === null && dialog.open) dialog.close();
    return () => {
      lenis?.start();
    };
  }, [lightbox, lenis]);

  // Close the lightbox if the page is hidden by <Activity> (navigation away).
  useLayoutEffect(() => () => setLightbox(null), []);

  const goTo = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const next = (index + images.length) % images.length;
    track.scrollTo({ left: next * track.clientWidth, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col" aria-roledescription="gallery" aria-label={`${title} photos`}>
      {/* Desktop / tablet */}
      <div className={clsx("hidden min-h-0 flex-1 gap-3 md:grid", thumbs.length ? "grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]" : "grid-cols-1")}>
        <PhotoButton image={images[0]} index={0} total={images.length} onOpen={setLightbox} preload sizes="(min-width: 768px) 66vw, 1px" />
        {thumbs.length > 0 && (
          <div className="grid min-h-0 gap-3" style={{ gridTemplateRows: `repeat(${thumbs.length}, minmax(0, 1fr))` }}>
            {thumbs.map((image, i) => (
              <PhotoButton key={i} image={image} index={i + 1} total={images.length} onOpen={setLightbox} sizes="(min-width: 768px) 30vw, 1px">
                {i === thumbs.length - 1 && (
                  <span className="absolute bottom-3 right-3 bg-paper px-3 py-2 text-[11px] tracking-[0.04em] text-ink-950">
                    View all photos ({images.length})
                  </span>
                )}
              </PhotoButton>
            ))}
          </div>
        )}
      </div>

      {/* Mobile swipe gallery */}
      <div className="flex min-h-0 flex-1 flex-col md:hidden">
        <div
          ref={trackRef}
          className="no-scrollbar flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto"
          onScroll={(e) => setActive(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        >
          {images.map((image, index) => (
            <div key={index} className="relative h-full w-full shrink-0 snap-center">
              <Image
                src={image.src}
                alt={image.alt}
                fill
                sizes="(min-width: 768px) 1px, 100vw"
                loading={index === 0 ? "eager" : "lazy"}
                className="object-cover"
                style={{ objectPosition: image.position }}
              />
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between text-[12px]">
          <div className="flex gap-2">
            <button type="button" className="grid size-11 place-items-center border border-white/40" onClick={() => goTo(active - 1)} aria-label="Previous photo">
              ←
            </button>
            <button type="button" className="grid size-11 place-items-center border border-white/40" onClick={() => goTo(active + 1)} aria-label="Next photo">
              →
            </button>
          </div>
          <p className="micro m-0" aria-live="polite">
            Photo {active + 1} of {images.length}
          </p>
          <button type="button" className="min-h-11 border-b border-current text-[11px]" onClick={() => setLightbox(active)}>
            View all
          </button>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        onClose={() => setLightbox(null)}
        aria-label={`${title}: all photos`}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink-950 p-0 text-white backdrop:bg-ink-950/80"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-white/15 px-[var(--pad)] py-4">
            <p className="eyebrow m-0">
              {title} · {images.length} photos
            </p>
            <button type="button" className="ghost-button text-white" onClick={() => setLightbox(null)} autoFocus>
              Close <span aria-hidden="true">✕</span>
            </button>
          </div>
          <div data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto px-[var(--pad)] py-6">
            <ul className="mx-auto grid max-w-[1200px] gap-6">
              {images.map((image, index) => (
                <li key={index} data-photo={index}>
                  <figure className="m-0">
                    <Image src={image.src} alt={image.alt} width={image.width} height={image.height} sizes="(min-width: 1200px) 1200px, 100vw" className="h-auto w-full" />
                    <figcaption className="mt-2 text-[12px] text-white/70">{image.alt}</figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </dialog>
    </div>
  );
}

function PhotoButton({
  image,
  index,
  total,
  onOpen,
  preload,
  sizes,
  children,
}: {
  image: ImageAsset;
  index: number;
  total: number;
  onOpen: (index: number) => void;
  preload?: boolean;
  sizes: string;
  children?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(index)}
      className="group relative block h-full min-h-0 w-full overflow-hidden bg-ink-900"
      aria-label={`Open photo ${index + 1} of ${total}: ${image.alt}`}
    >
      <Image
        src={image.src}
        alt={image.alt}
        fill
        sizes={sizes}
        preload={preload}
        className="object-cover transition-transform duration-700 ease-waterline group-hover:scale-[1.03]"
        style={{ objectPosition: image.position }}
      />
      {children}
    </button>
  );
}
