import type { Metadata } from "next";
import { Suspense } from "react";
import { formatFromPrice } from "@/lib/booking/format";
import { experienceWarnings } from "@/lib/admin/dashboard";
import { requireAbility } from "@/lib/auth/dal";
import { todayISO } from "@/lib/booking/format";
import { getExperiences } from "@/lib/data/experiences";
import { Card, LOADING, PageHeader, formatStamp } from "../components";
import { ExperienceTable } from "./ExperienceTable";

export const metadata: Metadata = { title: "Experiences" };

export default function ExperiencesAdminPage() {
  return (
    <>
      <PageHeader title="Experiences" description="The four experiences guests can book. Open one to change its details, price and availability." />
      <Suspense fallback={LOADING}>
        <Experiences />
      </Suspense>
    </>
  );
}

async function Experiences() {
  await requireAbility("read", "Experience");
  const rows = await getExperiences({ includeDisabled: true });
  const today = todayISO();
  return (
    <Card className="overflow-hidden">
      <ExperienceTable
        rows={rows.map((row) => {
          const price = formatFromPrice(row);
          return {
            slug: row.slug,
            title: row.title,
            tripType: row.tripType,
            enabled: row.enabled,
            warnings: experienceWarnings(row, today),
            price: `${price.value} ${price.suffix}`.trim(),
            updated: formatStamp(row.updatedAt),
          };
        })}
      />
    </Card>
  );
}
