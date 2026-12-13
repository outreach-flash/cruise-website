"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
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
      <Input label="Email" name="email" type="email" autoComplete="username" isRequired />
      <Input label="Password" name="password" type="password" autoComplete="current-password" isRequired />
      {error && (
        <p role="alert" className="m-0 text-caption-1-medium text-text-error-primary">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending || !hydrated} className="mt-2 w-full">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
