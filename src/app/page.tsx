import { connection } from "next/server";
import { Suspense } from "react";
import { ExperienceCollection } from "@/components/home/ExperienceCollection";
import { Hero } from "@/components/home/Hero";
import { Voyage } from "@/components/home/Voyage";
import { getCatalog } from "@/lib/data/experiences";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Suspense>
        <Catalog />
      </Suspense>
    </>
  );
}

async function Catalog() {
  // Render per request from the "use cache" entry. A fully static page must be re-prerendered after
  // updateTag("experiences"), and that runtime re-prerender hangs on Workers (500 on "/").
  await connection();
  const entries = await getCatalog();
  return (
    <>
      <ExperienceCollection entries={entries} />
      <Voyage entries={entries} />
    </>
  );
}
