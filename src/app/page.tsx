import { ExperienceCollection } from "@/components/home/ExperienceCollection";
import { Hero } from "@/components/home/Hero";
import { Voyage } from "@/components/home/Voyage";

export default function HomePage() {
  return (
    <>
      <Hero />
      <ExperienceCollection />
      <Voyage />
    </>
  );
}
