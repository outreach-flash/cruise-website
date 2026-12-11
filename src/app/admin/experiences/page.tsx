import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatFromPrice } from "@/lib/booking/format";
import { requireAbility } from "@/lib/auth/dal";
import { getExperiences } from "@/lib/data/experiences";

export const metadata: Metadata = { title: "Experiences" };

export default function ExperiencesAdminPage() {
  return (
    <section>
      <h1 className="mb-8 font-display text-[40px] leading-none">Experiences</h1>
      <Suspense fallback={<p className="text-[14px] text-ink-700">Loading…</p>}>
        <ExperienceTable />
      </Suspense>
    </section>
  );
}

async function ExperienceTable() {
  await requireAbility("read", "Experience");
  const rows = await getExperiences({ includeDisabled: true });
  return (
    <table className="w-full border-collapse text-left text-[14px]">
      <thead>
        <tr className="border-b border-mist text-ink-700">
          <th className="py-2 pr-4 font-normal">Title</th>
          <th className="py-2 pr-4 font-normal">Trip type</th>
          <th className="py-2 pr-4 font-normal">Status</th>
          <th className="py-2 pr-4 font-normal">Price</th>
          <th className="py-2 font-normal">Last updated</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const price = formatFromPrice(row);
          return (
            <tr key={row.slug} className="border-b border-mist">
              <td className="py-3 pr-4">
                <Link href={`/admin/experiences/${row.slug}`} className="text-link">
                  {row.title}
                </Link>
              </td>
              <td className="py-3 pr-4">{row.tripType}</td>
              <td className="py-3 pr-4">{row.enabled ? "On" : "Off"}</td>
              <td className="py-3 pr-4">
                {price.value} {price.suffix}
              </td>
              <td className="py-3">{row.updatedAt.slice(0, 16).replace("T", " ")} UTC</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
