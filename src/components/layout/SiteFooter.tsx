import Image from "next/image";
import { images } from "@/content/images";
import { BrandMark } from "./BrandMark";
import { ScrollLink } from "./ScrollLink";

const footerLinks = [
  { href: "/#experiences", label: "Experiences" },
  { href: "/#voyage", label: "Voyage" },
  { href: "/book", label: "Booking" },
  { href: "/about", label: "About us" },
  { href: "/contact", label: "Contact" },
];

/** Closing screen: CTA + footer bar together make exactly one viewport. */
export function SiteFooter() {
  return (
    <footer className="site-footer screen-section flex flex-col bg-ink-950 text-white">
      <div className="relative isolate flex min-h-0 flex-1 flex-col justify-center section-pad pt-header">
        <Image
          src={images.sunset.src}
          alt=""
          fill
          sizes="100vw"
          className="-z-20 object-cover object-[center_65%]"
        />
        <div
          className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(8,29,40,.92),rgba(8,29,40,.62))]"
          aria-hidden="true"
        />
        <p className="eyebrow mb-[30px] text-white">The water is waiting</p>
        <h2 className="display-heading mb-[45px] text-[clamp(56px,min(8vw,13dvh),126px)] xshort:mb-6">
          Where would you
          <br />
          <em>like to go?</em>
        </h2>
        <ScrollLink href="/book" className="text-link self-start text-white hover:text-brass">
          Plan your experience <span aria-hidden="true">↗</span>
        </ScrollLink>
      </div>

      <div className="flex min-h-[120px] flex-wrap items-center justify-between gap-[30px] border-t border-white/15 px-[var(--pad)] py-7 max-md:gap-4 max-md:py-5">
        <ScrollLink href="/" className="flex min-h-11 items-center gap-3 text-[12px] font-semibold tracking-[0.13em]">
          <BrandMark />
          <span>THE WATERLINE</span>
        </ScrollLink>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-[26px] gap-y-1 text-[11px] max-md:order-3 max-md:w-full max-md:justify-between max-md:gap-x-3">
          {footerLinks.map((link) => (
            <ScrollLink key={link.href} href={link.href} className="inline-flex min-h-11 items-center hover:text-brass">
              {link.label}
            </ScrollLink>
          ))}
        </nav>
        <p className="m-0 text-[9px] text-mist max-md:text-[8px]">Creative direction concept · Stock content</p>
      </div>
    </footer>
  );
}
