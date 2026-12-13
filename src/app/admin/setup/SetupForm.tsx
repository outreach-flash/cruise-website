"use client";

import { useActionState } from "react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { setupOwner } from "./actions";

export function SetupForm() {
  const [state, action, pending] = useActionState(setupOwner, undefined);
  return (
    <form action={action} className="grid gap-5">
      <Input label="Name" name="name" autoComplete="name" isRequired maxLength={100} />
      <Input label="Email" name="email" type="email" autoComplete="email" isRequired />
      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        isRequired
        minLength={MIN_PASSWORD_LENGTH}
        maxLength={128}
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
      />
      <Input label="Setup token" name="token" type="password" autoComplete="off" isRequired />
      {state?.error && (
        <p role="alert" className="m-0 text-caption-1-medium text-text-error-primary">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="mt-2 w-full">
        {pending ? "Creating…" : "Create owner"}
      </Button>
    </form>
  );
}
