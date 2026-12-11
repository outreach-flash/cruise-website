"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { useScrollTo } from "@/components/motion/SmoothScroll";

type ScrollLinkProps = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

/**
 * Link that smooth-scrolls to an in-page hash (e.g. "/#section" while on "/"),
 * and otherwise behaves like a normal Next.js <Link>.
 */
export function ScrollLink({ href, onClick, ...props }: ScrollLinkProps) {
  const pathname = usePathname();
  const scrollTo = useScrollTo();

  return (
    <Link
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        const [path, hash] = href.split("#");
        if (!hash || (path !== "" && path !== pathname)) return;
        const target = document.getElementById(hash);
        if (!target) return;
        event.preventDefault();
        scrollTo(target);
      }}
      {...props}
    />
  );
}
