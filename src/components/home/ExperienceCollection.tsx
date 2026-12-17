import { CardRail } from "@/components/experience/CardRail";
import { ExperienceCard } from "@/components/experience/ExperienceCard";
import { Section } from "@/components/layout/Section";
import { Reveal } from "@/components/motion/Reveal";
import { formatFromPrice } from "@/lib/booking/format";
import type { CatalogEntry } from "@/lib/catalog";

/** Home "four doors": one card per experience, leading to its product page (one product) or its cabinet. */
export function ExperienceCollection({ entries }: { entries: CatalogEntry[] }) {
  return (
    <Section
      id="experiences"
      aria-labelledby="experiences-title"
      className="flex flex-col bg-paper section-pad pb-[clamp(16px,4dvh,48px)] pt-[calc(var(--header-h)+clamp(12px,4dvh,48px))]"
    >
      <Reveal />
      <div className="mb-[clamp(16px,4dvh,56px)] grid items-end gap-[8vw] lg:grid-cols-[1.3fr_.7fr]">
        <div data-reveal>
          <p className="eyebrow mb-[clamp(10px,2.5dvh,30px)] text-ink-700">A different kind of travel</p>
          <h2 id="experiences-title" className="display-heading text-[clamp(44px,min(6.8vw,10dvh),108px)]">
            Choose your way
            <br />
            <em>to escape.</em>
          </h2>
        </div>
        <div data-reveal className="max-w-[410px] pb-[7px] max-lg:hidden">
          <p className="micro mb-[clamp(10px,2.5dvh,25px)] tracking-[0.18em] text-ink-700">The collection · 01—04</p>
          <p className="mb-[clamp(8px,2dvh,22px)] font-display text-[30px] leading-[1.15]">
            One coastline. Four ways to make it yours.
          </p>
          <p className="m-0 max-w-[38ch] text-ink-700 short:hidden">
            Compare the essentials, find your pace, then shape the experience around your party.
          </p>
        </div>
      </div>

      <CardRail label="Experiences" className="md:grid-cols-2 md:grid-rows-2 lg:grid-cols-4 lg:grid-rows-1">
        {entries.map(({ experience, products, href, fromPrice }) => (
          <ExperienceCard
            key={experience.slug}
            href={href}
            image={experience.image}
            index={experience.index}
            time={experience.time}
            meta={experience.meta}
            title={experience.title}
            subtitle={experience.tripType}
            description={experience.description}
            // fromPrice is null only when every product is on request, so products[0] then formats as such.
            price={formatFromPrice({ price: fromPrice ?? products[0].price })}
            cta={products.length > 1 ? "Explore options" : products[0].bookingMode === "quote" ? "Request a quote" : "Book now"}
            sizes="(min-width: 1024px) 25vw, (min-width: 768px) 50vw, 85vw"
          />
        ))}
      </CardRail>
    </Section>
  );
}
