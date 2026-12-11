import { connection } from "next/server";
import { CardRail } from "@/components/experience/CardRail";
import { ExperienceCard } from "@/components/experience/ExperienceCard";
import { Section } from "@/components/layout/Section";
import { Reveal } from "@/components/motion/Reveal";
import { getExperiences } from "@/lib/data/experiences";
import { formatFromPrice } from "@/lib/booking/format";

/** Home "four doors": one card per experience, leading straight to its booking page. */
export async function ExperienceCollection() {
  // Render per request from the "use cache" entry. A fully static page must be re-prerendered after
  // updateTag("experiences"), and that runtime re-prerender hangs on Workers (500 on "/").
  await connection();
  const experiences = await getExperiences();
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
        {experiences.map((experience) => (
          <ExperienceCard
            key={experience.slug}
            href={`/experiences/${experience.slug}`}
            image={experience.image}
            index={experience.index}
            time={experience.time}
            meta={experience.meta}
            title={experience.title}
            subtitle={experience.tripType}
            description={experience.description}
            price={formatFromPrice(experience)}
            cta={experience.bookingMode === "quote" ? "Request a quote" : "Book now"}
            sizes="(min-width: 1024px) 25vw, (min-width: 768px) 50vw, 85vw"
          />
        ))}
      </CardRail>
    </Section>
  );
}
