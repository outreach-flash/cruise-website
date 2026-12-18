import { cx } from "@/utils/cx";
import { connection } from "next/server";
import type { Metadata } from "next";
import Image from "next/image";
import { isMediaSrc } from "@/lib/media";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { BookingFlow } from "@/components/booking/BookingFlow";
import { MobileBookBar } from "@/components/experience/MobileBookBar";
import { ScreenPlaceholder } from "@/components/layout/Section";
import { getBookingFields } from "@/lib/data/booking-fields";
import { findVisibleProduct, specimenCode } from "@/lib/catalog";
import { getCatalog, getCatalogEntry } from "@/lib/data/experiences";
import { guestFieldsFor } from "@/lib/booking/custom-fields";
import { formatFromPrice } from "@/lib/booking/format";

export async function generateStaticParams() {
  return (await getCatalog()).flatMap((entry) => entry.products.map((p) => ({ slug: entry.experience.slug, product: p.slug })));
}

export async function generateMetadata({ params }: PageProps<"/experiences/[slug]/[product]">): Promise<Metadata> {
  await connection();
  const { slug, product: productSlug } = await params;
  const product = findVisibleProduct(await getCatalogEntry(slug), productSlug);
  if (!product) return { robots: { index: false } };
  return {
    title: `${product.title} · ${product.tripType}`,
    description: product.overview,
    openGraph: { images: [{ url: product.image.src, alt: product.image.alt }] },
  };
}

export default function ExperiencePage({ params }: PageProps<"/experiences/[slug]/[product]">) {
  // URL data stays behind Suspense so the App Shell can be shared (Partial Prefetching).
  return (
    <Suspense fallback={<ScreenPlaceholder />}>
      <ExperienceContent params={params} />
    </Suspense>
  );
}

/** One page per experience: every detail visible on the left, booking pinned on the right. */
async function ExperienceContent({ params }: Pick<PageProps<"/experiences/[slug]/[product]">, "params">) {
  // Per request, like the home page: a shell that holds catalog data is re-prerendered after
  // updateTag("experiences"), and on Workers that re-render comes back without its shell (blank page).
  await connection();
  const { slug, product: productSlug } = await params;
  const entry = await getCatalogEntry(slug);
  const product = findVisibleProduct(entry, productSlug);
  if (!entry || !product) notFound();
  const specimen = specimenCode(entry.products.indexOf(product));
  // Only what the form renders goes to the browser, not whole database rows.
  const guestFields = guestFieldsFor(await getBookingFields(), entry.experience.slug);

  const price = formatFromPrice(product);
  const isQuote = product.bookingMode === "quote";
  const [lead, ...rest] = product.gallery.slice(0, 3);
  const facts: [string, string][] = [
    ["Duration", product.duration],
    ["Party size", `${product.options.guests.min}–${product.options.guests.max} guests`],
    ["Meeting point", product.meetingPoint.name],
    [price.label, [price.value, price.suffix].filter(Boolean).join(" ")],
  ];

  return (
    <>
      <div className="bg-paper section-pad pb-[clamp(32px,6dvh,72px)] pt-[calc(var(--header-h)+clamp(12px,3dvh,32px))] max-lg:pb-[96px] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(340px,400px)] lg:items-start lg:gap-[clamp(32px,4vw,72px)]">
        <article aria-labelledby="experience-title" className="min-w-0">
          <nav aria-label="Breadcrumb" className="micro mb-3 text-ink-700">
            <Link href="/#experiences" className="hover:text-ink-950">
              Experiences
            </Link>{" "}
            /{" "}
            <Link href={entry.products.length > 1 ? entry.href : "/#experiences"} className="hover:text-ink-950">
              {entry.experience.title}
            </Link>{" "}
            / {product.title}
          </nav>

          {/* 3 photos: lead takes its height from the two stacked beside it; fewer get fixed ratios so nothing collapses */}
          <div className={cx("grid gap-2", rest.length === 2 && "sm:grid-cols-[2fr_1fr] sm:grid-rows-2", rest.length === 1 && "sm:grid-cols-2")}>
            <Photo
              image={lead}
              className={rest.length === 2 ? "aspect-[4/3] sm:row-span-2 sm:aspect-auto" : rest.length === 1 ? "aspect-[4/3]" : "aspect-[4/3] sm:aspect-[21/9]"}
              sizes={rest.length ? "(min-width: 1024px) 40vw, 100vw" : "(min-width: 1024px) 60vw, 100vw"}
              priority
            />
            {rest.map((image) => (
              <Photo key={image.src} image={image} className="aspect-[4/3] max-sm:hidden" sizes="(min-width: 1024px) 20vw, 33vw" />
            ))}
          </div>

          <p className="eyebrow mb-2 mt-6 text-ink-700">{specimen} · {product.tripType}</p>
          <h1 id="experience-title" className="display-heading mb-3 text-[clamp(40px,min(5vw,8dvh),72px)]">
            {product.title}
          </h1>
          <p className="micro mb-5 text-ink-700">{product.location}</p>
          {product.placeholder && <p className="micro mb-5 text-ink-700">Sample listing — operator details, photos and prices pending</p>}

          <dl className="m-0 grid grid-cols-2 gap-px border border-mist bg-mist md:grid-cols-4">
            {facts.map(([label, value]) => (
              <div key={label} className="bg-paper p-4">
                <dt className="micro mb-1 text-ink-700">{label}</dt>
                <dd className="m-0 text-[15px] leading-snug">{value}</dd>
              </div>
            ))}
          </dl>

          <Block title="About this experience">
            <p className="mb-4 max-w-[62ch] text-[16px] leading-relaxed">{product.overview}</p>
            <ul className="m-0 grid list-none gap-2 p-0 md:grid-cols-3 md:gap-6">
              {product.highlights.map((highlight) => (
                <li key={highlight} className="border-t border-ink-950 pt-3 text-[14px] leading-snug">
                  {highlight}
                </li>
              ))}
            </ul>
          </Block>

          <Block title="What's included">
            <div className="grid gap-6 sm:grid-cols-2">
              <List title="Included" items={product.inclusions} mark="+" />
              <List title="Not included" items={product.exclusions} mark="–" />
            </div>
          </Block>

          <Block title="Schedule">
            <ol className="m-0 max-w-[62ch] list-none p-0">
              {product.schedule.map((item) => (
                <li key={item.time + item.label} className="grid grid-cols-[96px_1fr] gap-3 border-t border-mist py-2.5 text-[15px]">
                  <span className="micro pt-1 text-ink-700">{item.time}</span>
                  {item.label}
                </li>
              ))}
            </ol>
          </Block>

          <div className="grid gap-x-12 md:grid-cols-2">
            <Block title="Meeting point">
              <p className="mb-1 font-display text-[24px] leading-tight">{product.meetingPoint.name}</p>
              <p className="micro mb-3 text-ink-700">{product.meetingPoint.address}</p>
              <p className="m-0 max-w-[48ch] text-[15px] leading-relaxed">{product.meetingPoint.instructions}</p>
            </Block>
            <Block title="Good to know">
              <List items={product.policies} mark="·" />
            </Block>
          </div>
        </article>

        <div className="mt-10 lg:sticky lg:top-[calc(var(--header-h)+16px)] lg:mt-0">
          <BookingFlow experienceSlug={entry.experience.slug} product={product} customFields={guestFields} />
        </div>
      </div>

      <MobileBookBar
        href="#book"
        label={isQuote ? "Request a quote" : "Book now"}
        priceLabel={price.label}
        priceValue={price.value}
        priceSuffix={price.suffix}
      />
    </>
  );
}

function Photo({ image, className, sizes, priority }: { image: { src: string; alt: string }; className: string; sizes: string; priority?: boolean }) {
  return (
    <div className={`relative overflow-hidden bg-ink-900 ${className}`}>
      <Image src={image.src} alt={image.alt} unoptimized={isMediaSrc(image.src)} fill sizes={sizes} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} className="object-cover" />
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-[clamp(28px,5dvh,48px)]">
      <h2 className="mb-4 border-b border-ink-950 pb-2 font-display text-[clamp(24px,3.2dvh,30px)] font-normal leading-tight">{title}</h2>
      {children}
    </section>
  );
}

function List({ title, items, mark }: { title?: string; items: string[]; mark: string }) {
  return (
    <div>
      {title && <p className="micro mb-2 text-ink-700">{title}</p>}
      <ul className="m-0 list-none space-y-2 p-0 text-[15px] leading-snug">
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
