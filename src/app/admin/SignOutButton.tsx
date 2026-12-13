"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { useHydrated } from "@/lib/useHydrated";

export function SignOutButton() {
  const router = useRouter();
  // onClick only exists after hydration; disabled until then so the click is not swallowed.
  const hydrated = useHydrated();
  return (
    <button
      type="button"
      className="ghost-button"
      disabled={!hydrated}
      onClick={async () => {
        await authClient.signOut();
        router.replace("/admin/login");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
