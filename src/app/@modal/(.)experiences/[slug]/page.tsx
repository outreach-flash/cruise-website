import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { CatalogModal } from "@/components/catalog/CatalogModal";
import { SpecimenCabinet } from "@/components/catalog/SpecimenCabinet";
import { getCatalog, getCatalogEntry } from "@/lib/data/experiences";

// Known slugs let the root layout's usePathname() resolve at prerender (Cache Components).
export async function generateStaticParams() {
  return (await getCatalog()).map((entry) => ({ slug: entry.experience.slug }));
}

/** Soft navigation from the site: the cabinet opens as a pop-over over the current page. */
export default function CabinetModal({ params }: PageProps<"/experiences/[slug]">) {
  return (
    <Suspense>
      <CabinetModalContent params={params} />
    </Suspense>
  );
}

async function CabinetModalContent({ params }: Pick<PageProps<"/experiences/[slug]">, "params">) {
  // Per request, like the home page: a shell that holds catalog data is re-prerendered after
  // updateTag("experiences"), and on Workers that re-render comes back without its shell (blank page).
  await connection();
  const entry = await getCatalogEntry((await params).slug);
  if (!entry) notFound();
  if (entry.products.length === 1) redirect(entry.href);
  return (
    <CatalogModal labelledBy="cabinet-modal-title">
      <SpecimenCabinet entry={entry} headingId="cabinet-modal-title" />
    </CatalogModal>
  );
}
