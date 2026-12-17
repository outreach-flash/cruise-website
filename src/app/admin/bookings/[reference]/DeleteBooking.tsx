"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/base/buttons/button";
import { deleteBooking } from "../actions";

/** Owner-only soft delete with an inline confirm step. */
export function DeleteBooking({ reference }: { reference: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const run = () =>
    start(async () => {
      const res = await deleteBooking(reference);
      if (res?.ok) router.push("/admin/bookings");
      else setError(res?.message ?? "Could not delete.");
    });

  return (
    <div className="adm-card-body grid gap-2 border-t border-separator-border pt-4">
      {confirming ? (
        <>
          <p className="m-0 text-caption-1-medium text-text-secondary">Delete this booking? It disappears from the inbox and the dashboard.</p>
          <div className="flex gap-2">
            <Button variant="danger" onClick={run} disabled={pending}>
              {pending ? "Deleting…" : "Yes, delete"}
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)} disabled={pending}>
              Keep it
            </Button>
          </div>
        </>
      ) : (
        <Button variant="secondary" onClick={() => setConfirming(true)}>
          Delete booking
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
