import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { requireAbility } from "@/lib/auth/dal";
import { getBookingFields } from "@/lib/data/booking-fields";
import { getExperiences } from "@/lib/data/experiences";
import { ActionForm } from "../ActionForm";
import { Badge, Card, LOADING, PageHeader } from "../components";
import { createBookingField, updateBookingField } from "./actions";

export const metadata: Metadata = { title: "Booking fields" };

const TYPES = [
  ["text", "Short text"],
  ["longtext", "Long text"],
  ["number", "Number"],
  ["yesno", "Yes / no"],
  ["choice", "Choice of options"],
  ["date", "Date"],
] as const;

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

const label = (htmlFor: string, text: string) => (
  <label className="field-label" htmlFor={htmlFor}>
    {text}
  </label>
);

function Common({ id, d, experiences }: { id: string; d?: { label: string; filledBy: string; required: boolean; options: string[]; experiences: string[]; type: string }; experiences: { slug: string; title: string }[] }): ReactNode {
  return (
    <>
      {label(`${id}-label`, "Name")}
      <input id={`${id}-label`} name="label" required maxLength={80} defaultValue={d?.label} className="field-input" placeholder="For example Dietary needs" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1">
          {label(`${id}-by`, "Who fills it in")}
          <select id={`${id}-by`} name="filledBy" defaultValue={d?.filledBy ?? "customer"} className="field-input">
            <option value="customer">Guest, on the booking form</option>
            <option value="staff">Staff, on the booking page</option>
          </select>
        </div>
        {!d && (
          <div className="grid gap-1">
            {label(`${id}-type`, "Answer type")}
            <select id={`${id}-type`} name="type" defaultValue="text" className="field-input">
              {TYPES.map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {(!d || d.type === "choice") && (
        <div className="grid gap-1">
          {label(`${id}-options`, d ? "Options, one per line" : "Options, one per line (only for a choice)")}
          <textarea id={`${id}-options`} name="options" rows={3} defaultValue={d?.options.join("\n")} className="field-input" />
        </div>
      )}
      <label className="flex items-center gap-2 text-[14px]">
        <input type="checkbox" name="required" defaultChecked={d?.required} /> Required
      </label>
      <fieldset className="m-0 grid gap-1 border-0 p-0">
        <legend className="field-label">Applies to</legend>
        <p className="m-0 text-[13px] text-ink-700">Leave all unticked to ask on every experience.</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {experiences.map((e) => (
            <label key={e.slug} className="flex items-center gap-2 text-[14px]">
              <input type="checkbox" name="experiences" value={e.slug} defaultChecked={d?.experiences.includes(e.slug)} /> {e.title}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

async function Fields() {
  await requireAbility("manage", "BookingField");
  const [fields, exps] = await Promise.all([getBookingFields(), getExperiences({ includeDisabled: true })]);
  const experiences = exps.map((e) => ({ slug: e.slug, title: e.title }));
  const typeLabel = new Map<string, string>(TYPES);

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[1fr_380px]">
      <ul className="m-0 grid list-none gap-4 p-0">
        {fields.length === 0 && (
          <li>
            <Card>
              <p className="adm-card-body m-0 text-ink-700">No extra fields yet. Add one on the right, for example “Dietary needs” (guest) or “Deposit received” (staff).</p>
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
                  <span className="text-[13px] text-ink-700">
                    {typeLabel.get(f.type)} · {f.filledBy === "customer" ? "Guest" : "Staff"}
                  </span>
                </span>
              }
            >
              <div className="adm-card-body">
                <ActionForm action={updateBookingField.bind(null, f.id)} submit="Save" className="grid gap-3">
                  <Common id={`f${f.id}`} d={f} experiences={experiences} />
                  <label className="flex items-center gap-2 text-[14px]">
                    <input type="checkbox" name="enabled" defaultChecked={f.enabled} /> On (turn off to hide it without losing past answers)
                  </label>
                </ActionForm>
              </div>
            </Card>
          </li>
        ))}
      </ul>

      <Card title="Add field">
        <div className="adm-card-body">
          <ActionForm action={createBookingField} submit="Add field" className="grid gap-3">
            <Common id="new" experiences={experiences} />
          </ActionForm>
        </div>
      </Card>
    </div>
  );
}
