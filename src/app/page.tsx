import { ExperienceCollection } from "@/components/home/ExperienceCollection";
import { Hero } from "@/components/home/Hero";
import { PlanSection, type PlanOption } from "@/components/home/PlanForm";
import { PlanProvider } from "@/components/home/PlanProvider";
import { Voyage } from "@/components/home/Voyage";
import { categories } from "@/content/categories";
import { getExperience } from "@/content/experiences";

const PLAN_LABELS: Record<string, string> = {
  yachts: "Private Yacht Charter",
  sunset: "Golden Hour Sunset Cruise",
  dinner: "Skyline Dinner Cruise",
  casinos: "Casino Night",
};

const planOptions: PlanOption[] = categories.flatMap((category) => {
  const experience = getExperience(category.featured);
  return experience ? [{ slug: experience.slug, label: PLAN_LABELS[category.slug] ?? experience.title, experience }] : [];
});

export default function HomePage() {
  return (
    <PlanProvider initial={planOptions[0].slug}>
      <Hero />
      <ExperienceCollection />
      <Voyage />
      <PlanSection options={planOptions} />
    </PlanProvider>
  );
}
