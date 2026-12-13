"use client";

import { useRouter } from "next/navigation";
import { RiLogoutBoxRLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { authClient } from "@/lib/auth/client";
import { useHydrated } from "@/lib/useHydrated";

export function SignOutButton() {
  const router = useRouter();
  // onClick only exists after hydration; disabled until then so the click is not swallowed.
  const hydrated = useHydrated();
  return (
    <Button
      variant="ghost"
      size="small"
      leadingIcon={RiLogoutBoxRLine}
      disabled={!hydrated}
      onClick={async () => {
        await authClient.signOut();
        router.replace("/admin/login");
        router.refresh();
      }}
    >
      Sign out
    </Button>
  );
}
