"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Field } from "@/components/forms/Field";
import { authClient } from "@/lib/auth/client";
import { useHydrated } from "@/lib/useHydrated";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // onSubmit is a client handler: it cannot run before hydration, so hold the button disabled until then.
  const hydrated = useHydrated();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    const { error } = await authClient.signIn.email({ email: String(form.get("email")), password: String(form.get("password")) });
    if (error) {
      setError(error.status === 429 ? "Too many attempts. Try again shortly." : "Wrong email or password.");
      setPending(false);
      return;
    }
    router.replace("/admin");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <Field label="Email" htmlFor="login-email">
        <input id="login-email" name="email" type="email" autoComplete="username" required className="field-input" />
      </Field>
      <Field label="Password" htmlFor="login-password">
        <input id="login-password" name="password" type="password" autoComplete="current-password" required className="field-input" />
      </Field>
      {error && (
        <p role="alert" className="m-0 text-[13px] text-error">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending || !hydrated} className="primary-button mt-2 w-full">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
