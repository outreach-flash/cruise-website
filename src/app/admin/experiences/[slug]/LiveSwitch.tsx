"use client";

import { useState, useTransition } from "react";
import { useToast } from "../../Toast";
import { setExperienceEnabled } from "./actions";

/** Visibility is a decision, not a form field: it saves on its own, instantly, and can be undone from the toast. */
export function LiveSwitch({ slug, enabled, canEdit }: { slug: string; enabled: boolean; canEdit: boolean }) {
  const [on, setOn] = useState(enabled);
  const [pending, start] = useTransition();
  const toast = useToast();

  const set = (next: boolean, isUndo = false) => {
    setOn(next); // optimistic: the switch moves before the server answers
    start(async () => {
      const result = await setExperienceEnabled(slug, next);
      if (!result?.ok) {
        setOn(!next);
        toast({ message: result?.message ?? "Could not change visibility.", tone: "error" });
        return;
      }
      toast({
        message: next ? "Live: listed and bookable." : "Off: hidden from the public site.",
        ...(isUndo ? {} : { actionLabel: "Undo", onAction: () => set(!next, true) }),
      });
    });
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={!canEdit || pending}
      onClick={() => set(!on)}
      title={canEdit ? undefined : "Only an owner can change this"}
      className="adm-live adm-press"
      data-on={on}
    >
      <span className="adm-live-track" aria-hidden="true">
        <span className="adm-live-knob" />
      </span>
      <span>{on ? "Live" : "Off"}</span>
    </button>
  );
}
