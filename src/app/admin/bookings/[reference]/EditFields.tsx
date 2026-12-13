"use client";

import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Input } from "@/components/base/input/input";
import { Select, SelectItem } from "@/components/base/select/select";
import { Textarea } from "@/components/base/textarea/textarea";

/** BoardUI controls for the booking edit form. Each renders a plain named input, so the server action reads them as before. */
export function ExtrasChecks({ extras, selected, disabled }: { extras: { id: string; label: string }[]; selected: string[]; disabled: boolean }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {extras.map((x) => (
        <Checkbox key={x.id} name="extras" value={x.id} defaultSelected={selected.includes(x.id)} isDisabled={disabled}>
          {x.label}
        </Checkbox>
      ))}
    </div>
  );
}

export function NotesField({ defaultValue, disabled }: { defaultValue: string; disabled: boolean }) {
  return <Textarea name="notes" label="Notes" rows={3} maxLength={1000} defaultValue={defaultValue} isDisabled={disabled} />;
}

type Field = { key: string; label: string; type: string; required: boolean; options: string[] };

export function CustomFieldInput({ f, value, disabled }: { f: Field; value: unknown; disabled: boolean }) {
  const name = `custom.${f.key}`;
  const label = f.required ? `${f.label} (required)` : f.label;
  if (f.type === "yesno")
    return (
      <fieldset className="m-0 grid gap-2 border-0 p-0">
        <legend className="text-caption-1-semibold text-text-secondary">{label}</legend>
        <Checkbox name={name} value="on" defaultSelected={value === true} isDisabled={disabled}>Yes</Checkbox>
      </fieldset>
    );
  if (f.type === "longtext") return <Textarea name={name} label={label} rows={3} defaultValue={String(value ?? "")} isDisabled={disabled} />;
  if (f.type === "choice")
    return (
      <Select name={name} label={label} defaultSelectedKey={String(value ?? "")} isDisabled={disabled}>
        <SelectItem id="">Not set</SelectItem>
        {f.options.map((o) => (
          <SelectItem key={o} id={o}>{o}</SelectItem>
        ))}
      </Select>
    );
  return (
    <Input
      name={name}
      label={label}
      // Numbers as text with a decimal keypad: type="number" would reject decimals without a step attribute. The server parses it.
      type={f.type === "date" ? "date" : "text"}
      inputMode={f.type === "number" ? "decimal" : undefined}
      defaultValue={String(value ?? "")}
      isDisabled={disabled}
    />
  );
}
