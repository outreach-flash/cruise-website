import clsx from "clsx";
import type { ComponentProps, ElementType } from "react";

type SectionProps<T extends ElementType> = {
  as?: T;
} & ComponentProps<T>;

/**
 * A full-viewport section: exactly 100dvh tall (see `.screen-section` in globals.css).
 * Every page is composed from these.
 */
export function Section<T extends ElementType = "section">({ as, className, ...props }: SectionProps<T>) {
  const Tag = (as ?? "section") as ElementType;
  return <Tag className={clsx("screen-section", className)} {...props} />;
}

/** Suspense fallback for URL-dependent pages: one dark viewport, no layout jump. */
export function ScreenPlaceholder() {
  return <Section aria-busy="true" aria-label="Loading" className="bg-ink-950" />;
}
