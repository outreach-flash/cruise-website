import type { MetadataRoute } from "next";
import { experiences } from "@/content/experiences";

const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/about",
    "/contact",
    ...experiences.map((experience) => `/experiences/${experience.slug}`),
  ];
  return paths.map((path) => ({ url: new URL(path, base).toString() }));
}
