import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { user } from "@/db/schema";
import { ROLES } from "@/lib/admin/staff-rules";
import { requireAbility } from "@/lib/auth/dal";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { Avatar } from "@/components/base/avatar/avatar";
import { ActionForm } from "../ActionForm";
import { PasswordInput, RoleSelect, TextInput } from "./StaffFields";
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

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}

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
              <div className="grid gap-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar size="md" color="neutral" initials={initials(row.name)} />
                    <p className="m-0 min-w-0">
                      <span className="text-body-medium text-text-primary">{row.name}</span>
                      {row.id === me.id && <span className="text-body-regular text-text-tertiary"> (you)</span>}
                      <span className="block truncate text-caption-1-medium text-text-secondary">{row.email}</span>
                    </p>
                  </div>
                  <Badge tone={row.role ?? "editor"} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <ActionForm action={setStaffRole} submit="Change role" className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="userId" value={row.id} />
                    <RoleSelect label={`Role for ${row.email}`} hideLabel defaultValue={row.role ?? "editor"} roles={ROLES} />
                  </ActionForm>
                  <ActionForm action={resetStaffPassword} submit="Reset password" className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="userId" value={row.id} />
                    <PasswordInput label={`New password for ${row.email}`} hideLabel minLength={MIN_PASSWORD_LENGTH} />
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
        <div className="p-5">
          <ActionForm action={createStaff} submit="Add staff member" className="grid gap-3">
            <TextInput name="name" label="Name" maxLength={100} />
            <TextInput name="email" label="Email" type="email" />
            <PasswordInput label="Password" minLength={MIN_PASSWORD_LENGTH} />
            <RoleSelect label="Role" defaultValue="editor" roles={ROLES} />
          </ActionForm>
        </div>
      </Card>
    </div>
  );
}
