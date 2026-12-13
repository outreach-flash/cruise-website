import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { defineAbilityFor, type Action, type AppAbility, type Subject } from "./ability";
import { getAuth } from "./server";

export type StaffUser = { id: string; name: string; email: string; role: "owner" | "editor" };

/** Any role other than exactly "owner" | "editor" is not staff. */
export const getStaffUser = cache(async (): Promise<StaffUser | null> => {
  const requestHeaders = await headers(); // read the request first so the prerender stops here
  await connection(); // Better Auth calls Math.random() while it is built; keep that out of any prerender
  const session = await (await getAuth()).api.getSession({ headers: requestHeaders });
  const user = session?.user;
  if (!user || user.banned || (user.role !== "owner" && user.role !== "editor")) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role };
});

export async function requireStaff(): Promise<StaffUser> {
  const user = await getStaffUser();
  if (!user) redirect("/admin/login");
  return user;
}

/** Signed out -> login. Signed in but not allowed -> 404 (`forbidden()` needs experimental.authInterrupts). */
export async function requireAbility(
  action: Action,
  subject: Subject,
): Promise<{ user: StaffUser; ability: AppAbility }> {
  const user = await requireStaff();
  const ability = defineAbilityFor(user);
  if (!ability.can(action, subject)) notFound();
  return { user, ability };
}
