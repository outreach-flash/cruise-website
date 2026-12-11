import { Suspense } from "react";
import { ExperienceCollection } from "@/components/home/ExperienceCollection";
import { Hero } from "@/components/home/Hero";
import { Voyage } from "@/components/home/Voyage";
import { getExperiences } from "@/lib/data/experiences";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Suspense>
        <ExperienceCollection />
      </Suspense>
      <Suspense>
        <Chapters />
      </Suspense>
    </>
  );
}

async function Chapters() {
  return <Voyage experiences={await getExperiences()} />;
}
