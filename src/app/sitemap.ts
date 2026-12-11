import type { MetadataRoute } from "next";
import { categories } from "@/content/categories";
import { experiences } from "@/content/experiences";

const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/book",
    "/about",
    "/contact",
    ...categories.map((category) => `/experiences/${category.slug}`),
    ...experiences.map((experience) => `/experiences/${experience.category}/${experience.slug}`),
  ];
  return paths.map((path) => ({ url: new URL(path, base).toString() }));
}
