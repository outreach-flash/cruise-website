import type { Metadata, Viewport } from "next";
import { SiteChrome } from "@/components/layout/SiteChrome";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { quattrocento, unna } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "The Waterline — Cruises, Casinos & Yachts",
    template: "%s · The Waterline",
  },
  description:
    "The Waterline — a cinematic concept for cruises, private yachts, dining and casino experiences.",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#102e3c",
};

export default function RootLayout({ children, modal }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${unna.variable} ${quattrocento.variable}`}>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <SiteChrome header={<SiteHeader />} footer={<SiteFooter />} modal={modal}>
          {children}
        </SiteChrome>
      </body>
    </html>
  );
}
