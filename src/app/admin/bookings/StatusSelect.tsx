"use client";

import { Select, SelectItem } from "@/components/base/select/select";

/** Submits as `status` with the surrounding form. */
export function StatusSelect({ defaultValue, options, disabled }: { defaultValue: string; options: readonly string[]; disabled?: boolean }) {
  return (
    <Select name="status" label="Move this request to" defaultSelectedKey={defaultValue} isDisabled={disabled} className="min-w-44">
      {options.map((s) => (
        <SelectItem key={s} id={s}>
          {s[0]!.toUpperCase() + s.slice(1)}
        </SelectItem>
      ))}
    </Select>
  );
}
