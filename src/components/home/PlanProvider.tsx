"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useScrollTo } from "@/components/motion/SmoothScroll";

interface PlanContextValue {
  experience: string;
  setExperience: (slug: string) => void;
  /** Select an experience and glide to the planner (voyage chapter CTAs). */
  planFor: (slug: string) => void;
}

const PlanContext = createContext<PlanContextValue | null>(null);

export function PlanProvider({ initial, children }: { initial: string; children: ReactNode }) {
  const [experience, setExperience] = useState(initial);
  const scrollTo = useScrollTo();

  const planFor = useCallback(
    (slug: string) => {
      setExperience(slug);
      scrollTo("#plan");
    },
    [scrollTo],
  );

  const value = useMemo(() => ({ experience, setExperience, planFor }), [experience, planFor]);
  return <PlanContext value={value}>{children}</PlanContext>;
}

export function usePlan(): PlanContextValue {
  const context = useContext(PlanContext);
  if (!context) throw new Error("usePlan must be used inside <PlanProvider>");
  return context;
}
