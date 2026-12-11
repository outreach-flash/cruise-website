import localFont from "next/font/local";

export const unna = localFont({
  src: "../fonts/Unna.ttf",
  variable: "--font-unna",
  weight: "400",
  style: "normal",
  display: "swap",
  fallback: ["Georgia", "serif"],
});

export const quattrocento = localFont({
  src: "../fonts/QuattrocentoSans.ttf",
  variable: "--font-quattro",
  weight: "400",
  style: "normal",
  display: "swap",
  fallback: ["Trebuchet MS", "sans-serif"],
});
