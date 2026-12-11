import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { user } from "@/db/schema";
import { ROLES } from "@/lib/admin/staff-rules";
import { requireAbility } from "@/lib/auth/dal";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { ActionForm } from "../ActionForm";
import { Badge, Card, LOADING, PageHeader } from "../components";
import { createStaff, removeStaff, resetStaffPassword, setStaffRole } from "./actions";

export const metadata: Metadata = { title: "Staff" };

export default function StaffPage() {
  return (
    <>
      <PageHeader title="Staff" description="Owners can do everything. Editors can change wording and photos only and never see bookings." />
      <Suspense fallback={LOADING}>
        <Staff />
      </Suspense>
    </>
  );
}

const roleSelect = (id: string, value: string) => (
  <select id={id} name="role" defaultValue={value} className="field-input">
    {ROLES.map((role) => (
      <option key={role} value={role}>
        {role}
      </option>
    ))}
  </select>
);

const passwordInput = (id: string) => (
  <input
    id={id}
    name="password"
    type="password"
    autoComplete="new-password"
    required
    minLength={MIN_PASSWORD_LENGTH}
    maxLength={128}
    placeholder={`New password (${MIN_PASSWORD_LENGTH}+ characters)`}
    className="field-input"
  />
);

async function Staff() {
  const { user: me } = await requireAbility("manage", "User");
  const rows = await (await getDb())
    .select({ id: user.id, name: user.name, email: user.email, role: user.role })
    .from(user)
    .orderBy(asc(user.email));

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[1fr_360px]">
      <ul className="m-0 grid list-none gap-4 p-0">
        {rows.map((row) => (
          <li key={row.id}>
            <Card>
              <div className="adm-card-body grid gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="m-0 min-w-0">
                    <strong>{row.name}</strong>
                    {row.id === me.id && <span className="text-ink-700"> (you)</span>}
                    <span className="block truncate text-[13px] text-ink-700">{row.email}</span>
                  </p>
                  <Badge tone={row.role ?? "editor"} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <ActionForm action={setStaffRole} submit="Change role" className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="userId" value={row.id} />
                    <label className="sr-only" htmlFor={`role-${row.id}`}>
                      Role for {row.email}
                    </label>
                    {roleSelect(`role-${row.id}`, row.role ?? "editor")}
                  </ActionForm>
                  <ActionForm action={resetStaffPassword} submit="Reset password" className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="userId" value={row.id} />
                    <label className="sr-only" htmlFor={`password-${row.id}`}>
                      New password for {row.email}
                    </label>
                    {passwordInput(`password-${row.id}`)}
                  </ActionForm>
                </div>
                {row.id !== me.id && (
                  <ActionForm action={removeStaff} submit={`Remove ${row.email}`} className="flex">
                    <input type="hidden" name="userId" value={row.id} />
                  </ActionForm>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ul>

      <Card title="Add staff member">
        <div className="adm-card-body">
          <ActionForm action={createStaff} submit="Add staff member" className="grid gap-3">
            <label className="field-label" htmlFor="new-name">
              Name
            </label>
            <input id="new-name" name="name" required maxLength={100} className="field-input" />
            <label className="field-label" htmlFor="new-email">
              Email
            </label>
            <input id="new-email" name="email" type="email" required className="field-input" />
            <label className="field-label" htmlFor="new-password">
              Password
            </label>
            {passwordInput("new-password")}
            <label className="field-label" htmlFor="new-role">
              Role
            </label>
            {roleSelect("new-role", "editor")}
          </ActionForm>
        </div>
      </Card>
    </div>
  );
}
