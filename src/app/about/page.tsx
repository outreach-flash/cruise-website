import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Section } from "@/components/layout/Section";
import { Reveal } from "@/components/motion/Reveal";
import { images } from "@/content/images";

export const metadata: Metadata = {
  title: "About us",
  description: "Who arranges your evening on the water, and who confirms your booking.",
};

const pillars = [
  {
    index: "01",
    title: "Who we are",
    copy: "A small Barcelona team of hosts and planners who know the marinas, the crews and the kitchens by name. [Operator to supply team bio.]",
  },
  {
    index: "02",
    title: "What we arrange",
    copy: "Yacht charters, sunset sails, dinner cruises and casino evenings — one place to compare, choose and request, with every detail written down.",
  },
  {
    index: "03",
    title: "Who confirms your booking",
    copy: "Each experience is run by a licensed local operator. They confirm availability and, for private charters, price your request directly.",
  },
];

const steps = [
  ["Request", "You choose an experience and send your details. A reference is issued immediately."],
  ["Confirm", "The operator checks availability — instantly for scheduled sailings, by quote for private charters."],
  ["Arrive", "You receive the meeting point, timings and a receipt. Your host meets you at the pier."],
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        id="about"
        image={images.dinner}
        eyebrow="About The Waterline"
        headline={["Arranged by people", "who know the water."]}
        intro="We bring the city's best evenings on the water into one place — and make sure you know exactly who is looking after you."
        footer={
          <>
            <span>Barcelona · Spain</span>
            <span className="max-md:hidden">Est. concept · 2026</span>
          </>
        }
      />

      <Section className="flex flex-col justify-center bg-paper section-pad pb-[clamp(16px,4dvh,48px)] pt-[calc(var(--header-h)+clamp(12px,4dvh,48px))]">
        <Reveal />
        <p data-reveal className="eyebrow mb-[clamp(10px,2.5dvh,30px)] text-ink-700">
          Trust is part of the product
        </p>
        <h2 data-reveal className="display-heading mb-[clamp(20px,5dvh,72px)] text-[clamp(44px,min(6.4vw,10dvh),100px)]">
          One place,
          <br />
          <em>real people.</em>
        </h2>
        <div className="grid gap-[clamp(14px,3dvh,32px)] md:grid-cols-3 md:gap-8">
          {pillars.map((pillar) => (
            <article data-reveal key={pillar.index} className="border-t border-ink-950 pt-[clamp(10px,2dvh,18px)]">
              <p className="micro mb-2 text-copper-deep">{pillar.index}</p>
              <h3 className="mb-2 font-display text-[clamp(24px,3.6dvh,34px)] font-normal leading-tight">{pillar.title}</h3>
              <p className="m-0 max-w-[40ch] text-[14px] leading-relaxed text-ink-700">{pillar.copy}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section className="flex flex-col justify-center bg-paper-blue section-pad pb-[clamp(16px,4dvh,48px)] pt-[calc(var(--header-h)+clamp(12px,4dvh,48px))]">
        <Reveal />
        <div className="grid items-end gap-[clamp(20px,5dvh,64px)] lg:grid-cols-[1.2fr_.8fr] lg:gap-[8vw]">
          <div>
            <p data-reveal className="eyebrow mb-[clamp(10px,2.5dvh,30px)] text-ink-700">
              How a booking works
            </p>
            <h2 data-reveal className="display-heading mb-[clamp(20px,4dvh,56px)] text-[clamp(44px,min(6vw,9.5dvh),96px)]">
              Request first,
              <br />
              <em>confirm next.</em>
            </h2>
            <ol className="m-0 grid list-none gap-[clamp(10px,2dvh,20px)] p-0">
              {steps.map(([title, copy], i) => (
                <li data-reveal key={title} className="grid grid-cols-[48px_1fr] gap-4 border-t border-ink-950/20 pt-3">
                  <span className="font-display text-[28px] leading-none">{String(i + 1).padStart(2, "0")}</span>
                  <span>
                    <strong className="block font-normal">{title}</strong>
                    <span className="text-[14px] text-ink-700">{copy}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div data-reveal className="flex flex-col items-start gap-3">
            <Link href="/#experiences" className="primary-button min-w-[260px]">
              Browse experiences <span aria-hidden="true">→</span>
            </Link>
            <Link href="/contact" className="ghost-button">
              Contact the team <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
