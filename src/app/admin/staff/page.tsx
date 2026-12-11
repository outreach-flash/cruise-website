import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { user } from "@/db/schema";
import { ROLES } from "@/lib/admin/staff-rules";
import { requireAbility } from "@/lib/auth/dal";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { ActionForm } from "../ActionForm";
import { createStaff, removeStaff, resetStaffPassword, setStaffRole } from "./actions";

export const metadata: Metadata = { title: "Staff" };

export default function StaffPage() {
  return (
    <section>
      <h1 className="mb-8 font-display text-[40px] leading-none">Staff</h1>
      <Suspense fallback={<p className="text-[14px] text-ink-700">Loading…</p>}>
        <Staff />
      </Suspense>
    </section>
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
    <div className="grid gap-12">
      <ul className="m-0 grid list-none gap-6 p-0">
        {rows.map((row) => (
          <li key={row.id} className="grid gap-3 border-b border-mist pb-6">
            <p className="m-0 text-[15px]">
              <strong>{row.name}</strong> · {row.email} · {row.role}
              {row.id === me.id && " (you)"}
            </p>
            <ActionForm action={setStaffRole} submit="Change role">
              <input type="hidden" name="userId" value={row.id} />
              <label className="sr-only" htmlFor={`role-${row.id}`}>
                Role for {row.email}
              </label>
              {roleSelect(`role-${row.id}`, row.role ?? "editor")}
            </ActionForm>
            <ActionForm action={resetStaffPassword} submit="Reset password">
              <input type="hidden" name="userId" value={row.id} />
              <label className="sr-only" htmlFor={`password-${row.id}`}>
                New password for {row.email}
              </label>
              {passwordInput(`password-${row.id}`)}
            </ActionForm>
            {row.id !== me.id && (
              <ActionForm action={removeStaff} submit={`Remove ${row.email}`}>
                <input type="hidden" name="userId" value={row.id} />
              </ActionForm>
            )}
          </li>
        ))}
      </ul>

      <div>
        <h2 className="mb-4 text-[20px]">Add staff</h2>
        <ActionForm action={createStaff} submit="Add staff member" className="grid max-w-md gap-4">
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
    </div>
  );
}
