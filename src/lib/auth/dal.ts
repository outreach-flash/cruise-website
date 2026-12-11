import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from "./server";

export type StaffUser = { id: string; name: string; email: string; role: "owner" | "editor" };

/** Any role other than exactly "owner" | "editor" is not staff. */
export const getStaffUser = cache(async (): Promise<StaffUser | null> => {
  const requestHeaders = await headers(); // read the request first so the prerender stops here
  const session = await (await getAuth()).api.getSession({ headers: requestHeaders });
  const user = session?.user;
  if (!user || (user.role !== "owner" && user.role !== "editor")) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role };
});

export async function requireStaff(): Promise<StaffUser> {
  const user = await getStaffUser();
  if (!user) redirect("/admin/login");
  return user;
}
