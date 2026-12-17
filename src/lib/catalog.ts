import type { ExperienceRecord, ProductRecord } from "@/content/types";

export type CatalogEntry = {
  experience: ExperienceRecord;
  products: ProductRecord[];
  href: string;
  fromPrice: ProductRecord["price"] | null;
};

const visible = (r: { enabled: boolean; deletedAt: string | null }) => r.enabled && r.deletedAt === null;

/** Featured first, then own, then admin sortOrder. */
export function orderProducts(products: ProductRecord[]): ProductRecord[] {
  return [...products].sort(
    (a, b) => Number(b.featured) - Number(a.featured) || Number(b.own) - Number(a.own) || a.sortOrder - b.sortOrder,
  );
}

export function buildCatalog(experiences: ExperienceRecord[], products: ProductRecord[]): CatalogEntry[] {
  return experiences
    .filter(visible)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .flatMap((experience) => {
      const list = orderProducts(products.filter((p) => p.experienceSlug === experience.slug && visible(p)));
      if (list.length === 0) return [];
      const priced = list.filter((p) => p.price.from !== null);
      const cheapest = priced.reduce<ProductRecord | null>(
        (best, p) => (best === null || p.price.from! < best.price.from! ? p : best),
        null,
      );
      return [
        {
          experience,
          products: list,
          href: list.length === 1 ? `/experiences/${experience.slug}/${list[0].slug}` : `/experiences/${experience.slug}`,
          fromPrice: cheapest?.price ?? null,
        },
      ];
    });
}

export function findVisibleProduct(entry: CatalogEntry | null, productSlug: string): ProductRecord | null {
  return entry?.products.find((p) => p.slug === productSlug) ?? null;
}

export function specimenCode(position: number): string {
  return `WL-${String(position + 1).padStart(2, "0")}`;
}
