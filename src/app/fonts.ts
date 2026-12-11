import localFont from "next/font/local";
import { Inter } from "next/font/google";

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

/** Numbers only: Quattrocento has no tabular figures, so stats and tables take their digits from Inter. */
export const numerals = Inter({ subsets: ["latin"], variable: "--font-numerals", display: "swap" });
