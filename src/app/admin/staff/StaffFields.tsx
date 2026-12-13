"use client";

import { Input } from "@/components/base/input/input";
import { Select, SelectItem } from "@/components/base/select/select";

export function RoleSelect({ label, defaultValue, roles, hideLabel }: { label: string; defaultValue: string; roles: readonly string[]; hideLabel?: boolean }) {
  return (
    <Select name="role" label={hideLabel ? undefined : label} aria-label={hideLabel ? label : undefined} defaultSelectedKey={defaultValue} className="min-w-36">
      {roles.map((r) => (
        <SelectItem key={r} id={r}>
          {r[0]!.toUpperCase() + r.slice(1)}
        </SelectItem>
      ))}
    </Select>
  );
}

export function PasswordInput({ label, minLength, hideLabel }: { label: string; minLength: number; hideLabel?: boolean }) {
  return (
    <Input
      name="password"
      type="password"
      autoComplete="new-password"
      isRequired
      minLength={minLength}
      maxLength={128}
      label={hideLabel ? undefined : label}
      aria-label={hideLabel ? label : undefined}
      placeholder={`${minLength}+ characters`}
      className="min-w-52"
    />
  );
}

export function TextInput(props: { name: string; label: string; type?: string; maxLength?: number }) {
  return <Input {...props} isRequired />;
}
