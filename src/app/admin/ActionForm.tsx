"use client";

import { startTransition, useActionState, type ReactNode } from "react";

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
      <button type="submit" disabled={pending} className="ghost-button">
        {pending ? "Saving…" : submit}
      </button>
      {state && (
        <p role={state.ok ? "status" : "alert"} className={state.ok ? "m-0 text-[13px]" : "m-0 text-[13px] text-error"}>
          {state.message}
        </p>
      )}
    </form>
  );
}
