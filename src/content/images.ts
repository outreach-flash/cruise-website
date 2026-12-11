import type { ImageAsset } from "./types";

/** Local, optimized stock photography. See CREDITS.md. */
export const images = {
  yacht: {
    src: "/images/hero.webp",
    alt: "Private yacht sailing on calm blue water",
    width: 2000,
    height: 1125,
    position: "center 52%",
  },
  sunset: {
    src: "/images/sunset.webp",
    alt: "Yacht deck overlooking a colorful sunset",
    width: 1800,
    height: 1013,
  },
  dinner: {
    src: "/images/dinner.webp",
    alt: "Candlelit dinner table prepared for guests",
    width: 1600,
    height: 900,
    position: "center 45%",
  },
  casino: {
    src: "/images/casino.webp",
    alt: "Elegant roulette table beneath warm pendant lights",
    width: 1200,
    height: 627,
  },
} satisfies Record<string, ImageAsset>;
