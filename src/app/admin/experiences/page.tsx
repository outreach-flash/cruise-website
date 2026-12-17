import type { Metadata } from "next";
import { Suspense } from "react";
import { validateGroup } from "@/lib/admin/group-form";
import { requireAbility } from "@/lib/auth/dal";
import { getAdminExperiences } from "@/lib/data/experiences";
import { ActionForm } from "../ActionForm";
import { Card, LOADING, PageHeader, formatStamp } from "../components";
import { Input } from "@/components/base/input/input";
import { createExperience } from "./actions";
import { ExperienceTable } from "./ExperienceTable";

export const metadata: Metadata = { title: "Experiences" };

export default function ExperiencesAdminPage() {
  return (
    <>
      <PageHeader title="Experiences" description="The experiences on the home page. Open one to change its copy and its products." />
      <Suspense fallback={LOADING}>
        <Experiences />
      </Suspense>
    </>
  );
}

async function Experiences() {
  const { ability } = await requireAbility("read", "Experience");
  const canManage = ability.can("manage", "Experience");
  const rows = await getAdminExperiences();
  return (
    <div className="grid gap-4">
      <Card className="overflow-hidden">
        <ExperienceTable
          canManage={canManage}
          rows={rows.map((row) => ({
            slug: row.slug,
            title: row.title,
            tripType: row.tripType,
            enabled: row.enabled,
            products: row.productCount,
            // Group-level copy only: a product's price or dates are warned about on the product.
            warnings: [
              ...(row.enabled ? [] : ["Hidden from the public site"]),
              ...(validateGroup(row).ok ? [] : ["Copy or photo missing"]),
              ...(row.enabled && row.productCount === 0 ? ["No products to book"] : []),
            ],
            updated: formatStamp(row.updatedAt),
          }))}
        />
      </Card>
      {canManage && (
        <Card title="New experience">
          <ActionForm action={createExperience} submit="Create" className="adm-card-body flex flex-wrap items-end gap-3">
            <Input name="title" label="Title" placeholder="e.g. Sunset Dinner" isRequired />
          </ActionForm>
        </Card>
      )}
    </div>
  );
}
