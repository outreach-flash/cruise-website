import { Suspense } from "react";
import { requireStaff } from "@/lib/auth/dal";

export default function AdminHome() {
  return (
    <Suspense fallback={null}>
      <SignedIn />
    </Suspense>
  );
}

async function SignedIn() {
  const user = await requireStaff();
  return (
    <section>
      <h1 className="mb-4 font-display text-[40px] leading-none">Welcome, {user.name}</h1>
      <p className="text-[14px] text-ink-700">
        Signed in as {user.email} · role: <strong>{user.role}</strong>
      </p>
    </section>
  );
}
