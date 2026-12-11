"use client";

import { useActionState } from "react";
import { Field } from "@/components/forms/Field";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { setupOwner } from "./actions";

export function SetupForm() {
  const [state, action, pending] = useActionState(setupOwner, undefined);
  return (
    <form action={action} className="grid gap-5">
      <Field label="Name" htmlFor="setup-name">
        <input id="setup-name" name="name" autoComplete="name" required maxLength={100} className="field-input" />
      </Field>
      <Field label="Email" htmlFor="setup-email">
        <input id="setup-email" name="email" type="email" autoComplete="email" required className="field-input" />
      </Field>
      <Field label="Password" htmlFor="setup-password" hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}>
        <input
          id="setup-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={128}
          className="field-input"
        />
      </Field>
      <Field label="Setup token" htmlFor="setup-token">
        <input id="setup-token" name="token" type="password" autoComplete="off" required className="field-input" />
      </Field>
      {state?.error && (
        <p role="alert" className="m-0 text-[13px] text-error">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="primary-button mt-2 w-full">
        {pending ? "Creating…" : "Create owner"}
      </button>
    </form>
  );
}
