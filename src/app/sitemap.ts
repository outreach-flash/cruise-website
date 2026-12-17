import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getCatalog } from "@/lib/data/experiences";

const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // dynamic, like the home page: a static re-prerender after updateTag hangs on Workers
  const catalog = await getCatalog();
  const paths = [
    "/",
    "/about",
    "/contact",
    ...catalog.flatMap(({ experience, products }) => [
      ...(products.length > 1 ? [`/experiences/${experience.slug}`] : []),
      ...products.map((product) => `/experiences/${experience.slug}/${product.slug}`),
    ]),
  ];
  return paths.map((path) => ({ url: new URL(path, base).toString() }));
}
