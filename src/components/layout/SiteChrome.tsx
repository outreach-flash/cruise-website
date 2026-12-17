"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SmoothScroll } from "@/components/motion/SmoothScroll";

/** Marketing chrome (header, footer, smooth scroll, @modal slot) everywhere except /admin. */
export function SiteChrome({ header, footer, modal, children }: { header: ReactNode; footer: ReactNode; modal: ReactNode; children: ReactNode }) {
  const main = <main id="main">{children}</main>;
  if (usePathname().startsWith("/admin")) return main;
  return (
    <SmoothScroll>
      {header}
      {main}
      {footer}
      {modal}
    </SmoothScroll>
  );
}
