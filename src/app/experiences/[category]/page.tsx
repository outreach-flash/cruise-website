import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CardRail } from "@/components/experience/CardRail";
import { ExperienceCard } from "@/components/experience/ExperienceCard";
import { PageHero } from "@/components/layout/PageHero";
import { ScrollLink } from "@/components/layout/ScrollLink";
import { ScreenPlaceholder, Section } from "@/components/layout/Section";
import { Reveal } from "@/components/motion/Reveal";
import { categories, getCategory } from "@/content/categories";
import { getExperiencesByCategory } from "@/content/experiences";
import { formatFromPrice } from "@/lib/booking/format";

export function generateStaticParams() {
  return categories.map((category) => ({ category: category.slug }));
}

export async function generateMetadata({ params }: PageProps<"/experiences/[category]">): Promise<Metadata> {
  const category = getCategory((await params).category);
  return category ? { title: category.name, description: category.description } : {};
}

export default function CategoryPage({ params }: PageProps<"/experiences/[category]">) {
  // URL data stays behind Suspense so the App Shell can be shared (Partial Prefetching).
  return (
    <Suspense fallback={<ScreenPlaceholder />}>
      <CategoryContent params={params} />
    </Suspense>
  );
}

async function CategoryContent({ params }: Pick<PageProps<"/experiences/[category]">, "params">) {
  const category = getCategory((await params).category);
  if (!category) notFound();
  const list = getExperiencesByCategory(category.slug);

  return (
    <>
      <PageHero
        id="category"
        image={category.image}
        eyebrow={category.hero.eyebrow}
        headline={category.hero.headline}
        intro={category.hero.intro}
        footer={
          <>
            <span>{category.meta}</span>
            <ScrollLink href="#collection" className="flex min-h-11 items-center gap-3">
              <span aria-hidden="true" className="h-[22px] w-px origin-top animate-[scroll-pulse_2s_ease-in-out_infinite] bg-white" />
              {list.length} experiences
            </ScrollLink>
            <span className="max-md:hidden">
              {category.priceLabel} {category.priceValue} {category.priceSuffix}
            </span>
          </>
        }
      />

      <Section
        id="collection"
        aria-labelledby="collection-title"
        className="flex flex-col bg-paper section-pad pb-[clamp(16px,4dvh,48px)] pt-[calc(var(--header-h)+clamp(12px,4dvh,48px))]"
      >
        <Reveal />
        <div className="mb-[clamp(16px,4dvh,56px)] flex flex-wrap items-end justify-between gap-6">
          <div data-reveal>
            <p className="eyebrow mb-[clamp(10px,2.5dvh,30px)] text-ink-700">Compare and choose · {category.index}</p>
            <h2 id="collection-title" className="display-heading text-[clamp(40px,min(6.4vw,9dvh),100px)]">
              {category.name.split(" ")[0]}
              <br />
              <em>{category.name.split(" ").slice(1).join(" ").toLowerCase()}.</em>
            </h2>
          </div>
          <nav data-reveal aria-label="Other categories" className="flex flex-wrap gap-2 max-md:hidden">
            {categories.map((other) => (
              <Link
                key={other.slug}
                href={`/experiences/${other.slug}`}
                aria-current={other.slug === category.slug ? "page" : undefined}
                className="inline-flex min-h-10 items-center border border-ink-950/25 px-4 text-[11px] tracking-[0.06em] transition-colors hover:border-ink-950 aria-[current=page]:border-ink-950 aria-[current=page]:bg-ink-950 aria-[current=page]:text-white"
              >
                {other.shortName}
              </Link>
            ))}
          </nav>
        </div>

        <CardRail
          label={`${category.name} experiences`}
          className={list.length >= 3 ? "md:grid-cols-2 md:grid-rows-1 lg:grid-cols-3" : "md:grid-cols-2 md:grid-rows-1"}
        >
          {list.map((experience, index) => (
            <ExperienceCard
              key={experience.slug}
              href={`/experiences/${category.slug}/${experience.slug}`}
              image={experience.image}
              index={String(index + 1).padStart(2, "0")}
              time={experience.options.times[0]}
              meta={`${experience.location} · ${experience.duration}`}
              title={experience.title}
              description={experience.highlight}
              price={formatFromPrice(experience)}
              cta="View experience"
              sizes="(min-width: 768px) 50vw, 85vw"
            />
          ))}
        </CardRail>
      </Section>
    </>
  );
}
