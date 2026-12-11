import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Staff sign in" };

export default function LoginPage() {
  return (
    <section className="mx-auto max-w-md">
      <h1 className="mb-8 font-display text-[40px] leading-none">Staff sign in</h1>
      <LoginForm />
    </section>
  );
}
