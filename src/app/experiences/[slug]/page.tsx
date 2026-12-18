import { connection } from "next/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { SpecimenCabinet } from "@/components/catalog/SpecimenCabinet";
import { ScreenPlaceholder } from "@/components/layout/Section";
import { getCatalog, getCatalogEntry } from "@/lib/data/experiences";

export async function generateStaticParams() {
  return (await getCatalog()).map((entry) => ({ slug: entry.experience.slug }));
}

export async function generateMetadata({ params }: PageProps<"/experiences/[slug]">): Promise<Metadata> {
  await connection();
  const entry = await getCatalogEntry((await params).slug);
  if (!entry) return { robots: { index: false } };
  const { experience } = entry;
  return {
    title: `${experience.title} · ${experience.tripType}`,
    description: experience.description,
    openGraph: { images: [{ url: experience.image.src, alt: experience.image.alt }] },
  };
}

/** Direct visit or refresh: the cabinet as a full page. Opened from the site it is the @modal pop-over instead. */
export default function CabinetPage({ params }: PageProps<"/experiences/[slug]">) {
  return (
    <Suspense fallback={<ScreenPlaceholder />}>
      <CabinetContent params={params} />
    </Suspense>
  );
}

async function CabinetContent({ params }: Pick<PageProps<"/experiences/[slug]">, "params">) {
  // Per request, like the home page: a shell that holds catalog data is re-prerendered after
  // updateTag("experiences"), and on Workers that re-render comes back without its shell (blank page).
  await connection();
  const entry = await getCatalogEntry((await params).slug);
  if (!entry) notFound();
  if (entry.products.length === 1) redirect(entry.href);
  return (
    <section className="min-h-dvh bg-paper section-pad pb-[clamp(40px,8dvh,96px)] pt-[calc(var(--header-h)+clamp(24px,5dvh,56px))]">
      <SpecimenCabinet entry={entry} headingId="cabinet-title" />
    </section>
  );
}
