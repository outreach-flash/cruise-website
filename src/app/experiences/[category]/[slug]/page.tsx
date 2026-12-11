import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { BookingPanel } from "@/components/experience/BookingPanel";
import { Gallery } from "@/components/experience/Gallery";
import { MobileBookBar } from "@/components/experience/MobileBookBar";
import { ScreenPlaceholder, Section } from "@/components/layout/Section";
import { getCategory } from "@/content/categories";
import { experiences, getExperience } from "@/content/experiences";
import { formatFromPrice } from "@/lib/booking/format";

export function generateStaticParams() {
  return experiences.map((experience) => ({ category: experience.category, slug: experience.slug }));
}

export async function generateMetadata({ params }: PageProps<"/experiences/[category]/[slug]">): Promise<Metadata> {
  const experience = getExperience((await params).slug);
  if (!experience) return {};
  return {
    title: experience.title,
    description: experience.overview,
    openGraph: { images: [{ url: experience.image.src, alt: experience.image.alt }] },
  };
}

export default function ExperiencePage({ params }: PageProps<"/experiences/[category]/[slug]">) {
  // URL data stays behind Suspense so the App Shell can be shared (Partial Prefetching).
  return (
    <Suspense fallback={<ScreenPlaceholder />}>
      <ExperienceContent params={params} />
    </Suspense>
  );
}

async function ExperienceContent({ params }: Pick<PageProps<"/experiences/[category]/[slug]">, "params">) {
  const { category: categorySlug, slug } = await params;
  const experience = getExperience(slug);
  const category = getCategory(categorySlug);
  if (!experience || !category || experience.category !== category.slug) notFound();

  const price = formatFromPrice(experience);
  const isQuote = experience.bookingMode === "quote";
  const bookHref = `/book?experience=${experience.slug}`;

  return (
    <>
      {/* 1 · Gallery */}
      <Section
        aria-labelledby="experience-title"
        className="flex flex-col bg-ink-950 text-white section-pad pb-[clamp(16px,4dvh,40px)] pt-[calc(var(--header-h)+clamp(12px,3dvh,32px))] max-lg:pb-[88px]"
      >
        <nav aria-label="Breadcrumb" className="micro mb-3 text-white/60">
          <Link href="/#experiences" className="hover:text-white">
            Experiences
          </Link>{" "}
          /{" "}
          <Link href={`/experiences/${category.slug}`} className="hover:text-white">
            {category.name}
          </Link>
        </nav>
        <div className="mb-[clamp(12px,3dvh,32px)] flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div>
            <h1 id="experience-title" className="display-heading text-[clamp(44px,min(6.4vw,10dvh),104px)]">
              {experience.title}
            </h1>
            <p className="micro mb-0 mt-3 text-white/75">
              {experience.location} · {experience.duration}
            </p>
          </div>
          <div className="flex items-end gap-8 max-lg:hidden">
            <p className="m-0 font-display text-[30px] leading-tight">
              <span className="mb-1 block font-body text-[8px] uppercase tracking-[0.13em] text-white/70">{price.label}</span>
              {price.value} {price.suffix && <small className="font-body text-[10px]">{price.suffix}</small>}
            </p>
            <Link
              href={bookHref}
              className="primary-button min-w-[220px] border-white bg-white text-ink-950 hover:bg-transparent hover:text-white"
            >
              {isQuote ? "Request a quote" : "Book now"} <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
        <Gallery images={experience.gallery} title={experience.title} />
        {experience.placeholder && (
          <p className="micro mb-0 mt-3 text-white/45 max-md:hidden">Sample listing — operator details, photos and prices pending</p>
        )}
      </Section>

      {/* 2–4 · Long-form content beside the sticky booking panel */}
      <div className="bg-paper section-pad lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)] lg:gap-[6vw]">
        <div>
          <Panel eyebrow="01 · Overview" title={["The", "experience."]}>
            <p className="mb-[clamp(16px,3.5dvh,36px)] max-w-[34ch] font-display text-[clamp(22px,3.4dvh,32px)] leading-[1.2]">
              {experience.overview}
            </p>
            <ol className="m-0 grid list-none gap-[clamp(8px,1.6dvh,14px)] p-0 md:grid-cols-3 md:gap-6">
              {experience.highlights.map((highlight, i) => (
                <li key={highlight} className="border-t border-ink-950 pt-3 text-[14px] leading-snug">
                  <span className="micro mb-1 block text-copper-deep">{String(i + 1).padStart(2, "0")}</span>
                  {highlight}
                </li>
              ))}
            </ol>
          </Panel>

          <Panel eyebrow="02 · Schedule & inclusions" title={["How the", "time unfolds."]}>
            <div className="grid gap-[clamp(16px,3.5dvh,40px)] md:grid-cols-2 md:gap-12">
              <ol className="m-0 list-none p-0">
                {experience.schedule.map((item) => (
                  <li key={item.time + item.label} className="grid grid-cols-[84px_1fr] gap-3 border-t border-mist py-[clamp(6px,1.4dvh,12px)] text-[14px]">
                    <span className="micro pt-1 text-ink-700">{item.time}</span>
                    {item.label}
                  </li>
                ))}
              </ol>
              <div className="grid grid-cols-2 gap-6">
                <List title="Included" items={experience.inclusions} mark="+" />
                <List title="Not included" items={experience.exclusions} mark="–" />
              </div>
            </div>
          </Panel>

          <Panel eyebrow="03 · Meeting point & policies" title={["Where to", "find us."]}>
            <div className="grid gap-[clamp(16px,3.5dvh,40px)] md:grid-cols-2 md:gap-12">
              <div>
                <p className="mb-1 font-display text-[26px] leading-tight">{experience.meetingPoint.name}</p>
                <p className="micro mb-3 text-ink-700">{experience.meetingPoint.address}</p>
                <p className="m-0 max-w-[44ch] text-[14px] text-ink-700">{experience.meetingPoint.instructions}</p>
              </div>
              <List title="Good to know" items={experience.policies} mark="·" />
            </div>
            <div className="mt-[clamp(20px,4dvh,48px)] flex flex-wrap items-center gap-6">
              <Link href={bookHref} className="primary-button min-w-[240px]">
                {isQuote ? "Request a quote" : "Book now"} <span aria-hidden="true">→</span>
              </Link>
              <Link href={`/experiences/${category.slug}`} className="ghost-button">
                <span aria-hidden="true">←</span> All {category.name.toLowerCase()}
              </Link>
            </div>
          </Panel>
        </div>

        <BookingPanel experience={experience} />
      </div>

      <MobileBookBar
        href={bookHref}
        label={isQuote ? "Request a quote" : "Book now"}
        priceLabel={price.label}
        priceValue={price.value}
        priceSuffix={price.suffix}
      />
    </>
  );
}

function Panel({ eyebrow, title, children }: { eyebrow: string; title: [string, string]; children: ReactNode }) {
  return (
    <Section className="flex flex-col justify-center pb-[clamp(16px,4dvh,48px)] pt-[calc(var(--header-h)+clamp(12px,3dvh,40px))] max-lg:pb-[88px]">
      <p className="eyebrow mb-[clamp(10px,2.5dvh,24px)] text-ink-700">{eyebrow}</p>
      <h2 className="display-heading mb-[clamp(16px,4dvh,48px)] text-[clamp(42px,min(5.6vw,9dvh),88px)]">
        {title[0]}
        <br />
        <em>{title[1]}</em>
      </h2>
      {children}
    </Section>
  );
}

function List({ title, items, mark }: { title: string; items: string[]; mark: string }) {
  return (
    <div>
      <p className="micro mb-2 text-ink-700">{title}</p>
      <ul className="m-0 list-none space-y-[clamp(4px,1dvh,8px)] p-0 text-[14px] leading-snug">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span aria-hidden="true" className="text-copper-deep">
              {mark}
            </span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
