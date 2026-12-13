"use client";

import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Input } from "@/components/base/input/input";
import { Select, SelectItem } from "@/components/base/select/select";
import { Textarea } from "@/components/base/textarea/textarea";
import { FIELD_TYPE_LABELS } from "@/lib/booking/custom-fields";


type Existing = { label: string; filledBy: string; required: boolean; options: string[]; experiences: string[]; type: string; enabled: boolean };

/** The controls shared by "Add field" and each saved field. Type is fixed once created, so saved answers keep their meaning. */
export function FieldControls({ d, experiences }: { d?: Existing; experiences: { slug: string; title: string }[] }) {
  return (
    <>
      <Input name="label" label="Name" isRequired maxLength={80} defaultValue={d?.label} placeholder="For example Dietary needs" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Select name="filledBy" label="Who fills it in" defaultSelectedKey={d?.filledBy ?? "customer"}>
          <SelectItem id="customer">Guest, on the booking form</SelectItem>
          <SelectItem id="staff">Staff, on the booking page</SelectItem>
        </Select>
        {!d && (
          <Select name="type" label="Answer type" defaultSelectedKey="text">
            {FIELD_TYPE_LABELS.map(([value, text]) => (
              <SelectItem key={value} id={value}>{text}</SelectItem>
            ))}
          </Select>
        )}
      </div>
      {(!d || d.type === "choice") && (
        <Textarea name="options" label="Options, one per line" hint={d ? undefined : "Only for a choice."} rows={3} defaultValue={d?.options.join("\n")} />
      )}
      <Checkbox name="required" value="on" defaultSelected={d?.required}>Required</Checkbox>
      <fieldset className="m-0 grid gap-2 border-0 p-0">
        <legend className="text-caption-1-semibold text-text-secondary">Applies to</legend>
        <p className="m-0 text-caption-1-medium text-text-tertiary">Leave all unticked to ask on every experience.</p>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {experiences.map((e) => (
            <Checkbox key={e.slug} name="experiences" value={e.slug} defaultSelected={d?.experiences.includes(e.slug)}>
              {e.title}
            </Checkbox>
          ))}
        </div>
      </fieldset>
      {d && (
        <Checkbox name="enabled" value="on" defaultSelected={d.enabled}>
          On (turn off to hide it without losing past answers)
        </Checkbox>
      )}
    </>
  );
}
