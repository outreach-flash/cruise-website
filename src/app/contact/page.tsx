import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Section } from "@/components/layout/Section";
import { images } from "@/content/images";

export const metadata: Metadata = {
  title: "Contact",
  description: "Email, phone and WhatsApp for The Waterline.",
};

/** Placeholder channels — the operator must supply verified details before launch (PRD §5, §7). */
const channels = [
  { label: "Email", value: "hello@thewaterline.example", note: "Replies within one working day", href: "mailto:hello@thewaterline.example" },
  { label: "Phone", value: "+91 22 0000 0000", note: "Daily 10:00–20:00 IST", href: "tel:+912200000000" },
  { label: "WhatsApp", value: "+91 90000 00000", note: "Quick questions & on-the-day changes", href: "https://wa.me/919000000000" },
  { label: "Office", value: "Moll de la Fusta, Barcelona", note: "By appointment" },
];

export default function ContactPage() {
  return (
    <>
      <Section
        aria-labelledby="contact-title"
        className="isolate flex items-center bg-ink-950 text-white section-pad pb-[clamp(16px,4dvh,48px)] pt-[calc(var(--header-h)+clamp(12px,3dvh,40px))]"
      >
        <Image src={images.sunset.src} alt="" fill loading="eager" fetchPriority="high" sizes="100vw" className="-z-20 object-cover" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(6,24,34,.88),rgba(6,24,34,.5)_60%,rgba(6,24,34,.3))]" />

        <div className="grid w-full items-center gap-[clamp(16px,4dvh,48px)] lg:grid-cols-[1fr_minmax(360px,460px)] lg:gap-[8vw]">
          <div>
            <p className="eyebrow mb-[clamp(10px,2.5dvh,30px)] max-md:text-[9px]">Contact</p>
            <h1 id="contact-title" className="display-heading mb-[clamp(12px,3dvh,32px)] text-[clamp(48px,min(7.6vw,12dvh),124px)] max-md:text-[clamp(42px,min(13vw,7dvh),72px)]">
              Talk to
              <br />
              <em>the team.</em>
            </h1>
            <p className="m-0 max-w-[420px] text-[16px] leading-relaxed text-white/85 max-md:hidden">
              Questions about an experience, a special occasion or an existing booking — message us directly. Mention your booking reference if you have one.
            </p>
          </div>
          {/* Text sits on a solid panel over photography (PRD §6) */}
          <div className="bg-paper p-[clamp(18px,3.5dvh,36px)] text-ink-950">
            <p className="eyebrow mb-4 text-ink-700">Message us directly</p>
            <ul className="m-0 grid list-none gap-4 p-0">
              {channels.flatMap((c) =>
                c.href ? (
                  <li key={c.label}>
                    <a href={c.href} className="block border-t border-ink-950 pt-3 hover:text-copper-deep focus-visible:text-copper-deep">
                      <span className="micro block text-ink-700">{c.label}</span>
                      <span className="block font-display text-[clamp(20px,3dvh,26px)] leading-tight">{c.value}</span>
                      <span className="block text-[12px] text-ink-700">{c.note}</span>
                    </a>
                  </li>
                ) : [],
              )}
            </ul>
            <p className="micro mb-0 mt-4 text-ink-700">Have a booking? Include your reference, e.g. WL-7K3QX9.</p>
          </div>
        </div>
      </Section>

      <Section className="flex flex-col justify-center bg-paper section-pad pb-[clamp(16px,4dvh,48px)] pt-[calc(var(--header-h)+clamp(12px,4dvh,48px))]">
        <p className="eyebrow mb-[clamp(10px,2.5dvh,30px)] text-ink-700">Verified channels</p>
        <h2 className="display-heading mb-[clamp(20px,5dvh,64px)] text-[clamp(44px,min(6.4vw,10dvh),100px)]">
          Every way
          <br />
          <em>to reach us.</em>
        </h2>
        <ul className="m-0 grid list-none gap-[clamp(12px,2.6dvh,28px)] p-0 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {channels.map((channel) => (
            <li key={channel.label} className="border-t border-ink-950 pt-3">
              <p className="micro mb-1 text-ink-700">{channel.label}</p>
              <p className="mb-1 font-display text-[clamp(20px,3dvh,26px)] leading-tight">{channel.value}</p>
              <p className="m-0 text-[12px] text-ink-700">{channel.note}</p>
            </li>
          ))}
        </ul>
        <p className="micro mb-0 mt-[clamp(14px,3dvh,32px)] text-ink-700">
          Placeholder details — verified business channels to be supplied by the operator.
        </p>
        <div className="mt-[clamp(14px,3dvh,40px)] flex flex-wrap gap-6">
          <Link href="/#experiences" className="ghost-button">
            Browse experiences <span aria-hidden="true">→</span>
          </Link>
          <Link href="/about" className="ghost-button">
            About us <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </Section>
    </>
  );
}
