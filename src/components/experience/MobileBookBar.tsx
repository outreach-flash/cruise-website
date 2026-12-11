"use client";

import clsx from "clsx";
import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * Mobile: a bottom action bar that stays visible while reading and jumps to the
 * booking form — stepping aside once the form or the footer is on screen.
 */
export function MobileBookBar({
  href,
  label,
  priceLabel,
  priceValue,
  priceSuffix,
}: {
  href: string;
  label: string;
  priceLabel: string;
  priceValue: string;
  priceSuffix?: string;
}) {
  const [footerVisible, setFooterVisible] = useState(false);

  // Step aside while the footer or the booking form itself is on screen, so it never covers the form's buttons.
  useEffect(() => {
    const targets = [...document.querySelectorAll(".site-footer, #book")];
    if (!targets.length) return;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        }
        setFooterVisible(visible.size > 0);
      },
      { threshold: 0 },
    );
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className={clsx(
        "no-print fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-white/15 bg-ink-950 px-[var(--pad)] py-3 text-white transition-transform duration-300 lg:hidden",
        footerVisible && "translate-y-full",
      )}
    >
      <p className="m-0 font-display text-[24px] leading-none">
        <span className="mb-1 block font-body text-[8px] uppercase tracking-[0.13em] text-white/70">{priceLabel}</span>
        {priceValue} {priceSuffix && <small className="font-body text-[10px]">{priceSuffix}</small>}
      </p>
      <Link
        href={href}
        tabIndex={footerVisible ? -1 : 0}
        className="inline-flex min-h-12 items-center gap-5 bg-white px-5 text-[12px] tracking-[0.04em] text-ink-950"
      >
        {label} <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
