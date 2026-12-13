import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAbility } from "@/lib/auth/dal";
import { getBookingFields } from "@/lib/data/booking-fields";
import { getExperiences } from "@/lib/data/experiences";
import { ActionForm } from "../ActionForm";
import { Badge, Card, LOADING, PageHeader } from "../components";
import { createBookingField, updateBookingField } from "./actions";
import { FIELD_TYPE_LABELS } from "@/lib/booking/custom-fields";
import { FieldControls } from "./FieldForm";

export const metadata: Metadata = { title: "Booking fields" };

export default function BookingFieldsPage() {
  return (
    <>
      <PageHeader
        title="Booking fields"
        description="Extra questions on every booking. Guests answer the “Guest” ones on the booking form; staff fill in the “Staff” ones on the booking page."
      />
      <Suspense fallback={LOADING}>
        <Fields />
      </Suspense>
    </>
  );
}

async function Fields() {
  await requireAbility("manage", "BookingField");
  const [fields, exps] = await Promise.all([getBookingFields(), getExperiences({ includeDisabled: true })]);
  const experiences = exps.map((e) => ({ slug: e.slug, title: e.title }));
  const typeLabel = new Map<string, string>(FIELD_TYPE_LABELS);

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[1fr_380px]">
      <ul className="m-0 grid list-none gap-4 p-0">
        {fields.length === 0 && (
          <li>
            <Card>
              <p className="m-0 p-5 text-body-regular text-text-secondary">No extra fields yet. Add one on the right, for example “Dietary needs” (guest) or “Deposit received” (staff).</p>
            </Card>
          </li>
        )}
        {fields.map((f) => (
          <li key={f.id}>
            <Card
              title={f.label}
              aside={
                <span className="flex items-center gap-2">
                  <Badge tone={f.enabled ? "confirmed" : "cancelled"}>{f.enabled ? "On" : "Off"}</Badge>
                  <span className="text-caption-1-medium text-text-secondary">
                    {typeLabel.get(f.type)} · {f.filledBy === "customer" ? "Guest" : "Staff"}
                  </span>
                </span>
              }
            >
              <div className="p-5">
                <ActionForm action={updateBookingField.bind(null, f.id)} submit="Save" className="grid gap-3">
                  <FieldControls d={f} experiences={experiences} />
                </ActionForm>
              </div>
            </Card>
          </li>
        ))}
      </ul>

      <Card title="Add field">
        <div className="p-5">
          <ActionForm action={createBookingField} submit="Add field" className="grid gap-3">
            <FieldControls experiences={experiences} />
          </ActionForm>
        </div>
      </Card>
    </div>
  );
}
