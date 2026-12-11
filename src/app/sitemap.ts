import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getExperiences } from "@/lib/data/experiences";

const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // dynamic, like the home page: a static re-prerender after updateTag hangs on Workers
  const experiences = await getExperiences();
  const paths = [
    "/",
    "/about",
    "/contact",
    ...experiences.map((experience) => `/experiences/${experience.slug}`),
  ];
  return paths.map((path) => ({ url: new URL(path, base).toString() }));
}
