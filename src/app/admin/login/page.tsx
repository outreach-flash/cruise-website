import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Staff sign in" };

export default function LoginPage() {
  return (
    <section className="mx-auto mt-[8vh] max-w-[420px]">
      <p className="mb-6 text-center font-display text-[26px] leading-none">The Waterline</p>
      <div className="rounded-3xl border border-border-button-default bg-background-primary-default p-8 shadow-xs">
        <h1 className="m-0 mb-1 text-title-2-medium text-text-primary">Sign in</h1>
        <p className="m-0 mb-6 text-body-regular text-text-secondary">Staff only. Use the account the owner created for you.</p>
        <LoginForm />
      </div>
    </section>
  );
}
