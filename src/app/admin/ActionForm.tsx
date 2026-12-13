"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import { Button } from "@/components/base/buttons/button";
import { useHydrated } from "@/lib/useHydrated";

export type ActionState = { ok: boolean; message: string } | undefined;

type Props = {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  submit: string;
  children?: ReactNode;
  className?: string;
};

/** A small form bound to one server action, showing its result inline. */
export function ActionForm({ action, submit, children, className = "flex flex-wrap items-end gap-3" }: Props) {
  const [state, run, pending] = useActionState(action, undefined);
  // The submit is a client handler (preventDefault below), so it only works once hydrated.
  const hydrated = useHydrated();
  return (
    <form
      // Same as ExperienceForm: onSubmit skips React's automatic form reset, so a rejected submit keeps its input.
      action={run}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => run(data));
      }}
      className={className}
    >
      {children}
      <Button type="submit" variant="secondary" disabled={pending || !hydrated}>
        {pending ? "Saving…" : submit}
      </Button>
      {state && (
        <p role={state.ok ? "status" : "alert"} className={state.ok ? "m-0 text-caption-1-medium text-text-secondary" : "m-0 text-caption-1-medium text-text-error-primary"}>
          {state.message}
        </p>
      )}
    </form>
  );
}
