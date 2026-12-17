"use client";

import { useState, useTransition } from "react";
import { Switch } from "@/components/base/switch/switch";
import { SwitchCard } from "@/components/base/switch/switch-card";
import { toast } from "@/components/base/toast/toast";

/** Featured products sort first and wear the Featured plate. Saves on its own, like the Live switch. */
export function FeaturedSwitch({
  featured, canEdit, onChange, compact, label,
}: {
  featured: boolean;
  canEdit: boolean;
  /** A server action bound to the row, e.g. `setProductFeatured.bind(null, experienceSlug, slug)`. */
  onChange: (featured: boolean) => Promise<{ ok: boolean; message?: string } | undefined>;
  /** A bare switch for table rows; `label` names it for screen readers. */
  compact?: boolean;
  label?: string;
}) {
  const [on, setOn] = useState(featured);
  const [pending, start] = useTransition();

  const set = (next: boolean, isUndo = false) => {
    setOn(next);
    start(async () => {
      const result = await onChange(next);
      if (!result?.ok) {
        setOn(!next);
        toast.error(result?.message ?? "Could not change featuring.");
        return;
      }
      toast.success(next ? "Featured: first in its list." : "No longer featured.", {
        actions: isUndo ? undefined : [{ label: "Undo", onClick: () => set(!next, true) }],
      });
    });
  };

  if (compact) return <Switch aria-label={label ?? "Featured"} isSelected={on} onChange={(v) => set(v)} isDisabled={!canEdit || pending} />;
  return (
    <SwitchCard
      isSelected={on}
      onChange={(v) => set(v)}
      isDisabled={!canEdit || pending}
      title={on ? "Featured" : "Not featured"}
      description={canEdit ? (on ? "First in its list, with the Featured plate" : "Listed in the usual order") : "Only an owner can change this"}
    />
  );
}
