"use client";

import { DeleteConfirm } from "../../DeleteConfirm";
import { deleteBooking } from "../actions";

/** Owner-only soft delete with an inline confirm step. */
export function DeleteBooking({ reference }: { reference: string }) {
  return (
    <DeleteConfirm
      className="adm-card-body grid gap-2 border-t border-separator-border pt-4"
      label="Delete booking"
      question="Delete this booking? It disappears from the inbox and the dashboard."
      action={deleteBooking.bind(null, reference)}
      redirectTo="/admin/bookings"
    />
  );
}
