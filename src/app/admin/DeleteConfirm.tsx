"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/base/buttons/button";

type Result = { ok: boolean; message?: string } | undefined;

/**
 * Soft delete with an in-page confirm step (never a browser dialog). The confirm button takes focus when it appears.
 * Goes to `redirectTo` afterwards, or refreshes the current page.
 */
export function DeleteConfirm({
  label, question, action, redirectTo, size = "medium", className,
}: {
  label: string;
  question: string;
  action: () => Promise<Result>;
  redirectTo?: string;
  size?: "small" | "medium";
  className?: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const run = () =>
    start(async () => {
      const res = await action();
      if (!res?.ok) return setError(res?.message ?? "Could not delete.");
      if (redirectTo) router.push(redirectTo);
      else router.refresh();
    });

  return (
    <div className={className ?? "grid gap-2"}>
      {confirming ? (
        <>
          <p className="m-0 text-caption-1-medium text-text-secondary">{question}</p>
          <div className="flex gap-2">
            <Button variant="danger" size={size} autoFocus onClick={run} disabled={pending}>
              {pending ? "Deleting…" : "Yes, delete"}
            </Button>
            <Button variant="ghost" size={size} onClick={() => setConfirming(false)} disabled={pending}>
              Keep it
            </Button>
          </div>
        </>
      ) : (
        <Button variant="secondary" size={size} onClick={() => setConfirming(true)}>
          {label}
        </Button>
      )}
      {error && (
        <p role="alert" className="m-0 text-caption-1-medium text-text-error-primary">
          {error}
        </p>
      )}
    </div>
  );
}
