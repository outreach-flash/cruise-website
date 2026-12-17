"use client";

import { useState, useTransition } from "react";
import { SwitchCard } from "@/components/base/switch/switch-card";
import { toast } from "@/components/base/toast/toast";

/** Visibility is a decision, not a form field: it saves on its own, instantly, and can be undone from the toast. */
export function LiveSwitch({
  enabled, canEdit, onChange,
}: {
  enabled: boolean;
  canEdit: boolean;
  /** A server action bound to the row, e.g. `setExperienceEnabled.bind(null, slug)`. */
  onChange: (enabled: boolean) => Promise<{ ok: boolean; message?: string } | undefined>;
}) {
  const [on, setOn] = useState(enabled);
  const [pending, start] = useTransition();

  const set = (next: boolean, isUndo = false) => {
    setOn(next); // optimistic: the switch moves before the server answers
    start(async () => {
      const result = await onChange(next);
      if (!result?.ok) {
        setOn(!next);
        toast.error(result?.message ?? "Could not change visibility.");
        return;
      }
      toast.success(next ? "Live: listed and bookable." : "Off: hidden from the public site.", {
        actions: isUndo ? undefined : [{ label: "Undo", onClick: () => set(!next, true) }],
      });
    });
  };

  return (
    <SwitchCard
      isSelected={on}
      onChange={(v) => set(v)}
      isDisabled={!canEdit || pending}
      title={on ? "Live" : "Off"}
      description={canEdit ? (on ? "Listed and bookable" : "Hidden from the public site") : "Only an owner can change this"}
    />
  );
}
