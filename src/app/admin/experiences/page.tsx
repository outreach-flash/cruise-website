import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatFromPrice } from "@/lib/booking/format";
import { experienceWarnings } from "@/lib/admin/dashboard";
import { requireAbility } from "@/lib/auth/dal";
import { todayISO } from "@/lib/booking/format";
import { getExperiences } from "@/lib/data/experiences";
import { Badge, Card, LOADING, PageHeader, formatStamp } from "../components";

export const metadata: Metadata = { title: "Experiences" };

export default function ExperiencesAdminPage() {
  return (
    <>
      <PageHeader title="Experiences" description="The four experiences guests can book. Open one to change its details, price and availability." />
      <Suspense fallback={LOADING}>
        <ExperienceTable />
      </Suspense>
    </>
  );
}

async function ExperienceTable() {
  await requireAbility("read", "Experience");
  const rows = await getExperiences({ includeDisabled: true });
  const today = todayISO();
  return (
    <Card>
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Experience</th>
              <th>Trip type</th>
              <th>Status</th>
              <th>Health</th>
              <th className="adm-num">Price</th>
              <th>Last updated</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const price = formatFromPrice(row);
              return (
                <tr key={row.slug} className="adm-rise" style={{ "--i": i } as CSSProperties}>
                  <td>
                    <Link href={`/admin/experiences/${row.slug}`} className="text-link">
                      {row.title}
                    </Link>
                  </td>
                  <td>{row.tripType}</td>
                  <td>
                    <Badge tone={row.enabled ? "on" : "off"} />
                  </td>
                  <td>
                    {experienceWarnings(row, today).length === 0 ? (
                      <span className="text-ink-700">OK</span>
                    ) : (
                      experienceWarnings(row, today).map((w) => (
                        <span key={w} className="adm-warn">
                          {w}
                        </span>
                      ))
                    )}
                  </td>
                  <td className="adm-num">
                    {price.value} {price.suffix}
                  </td>
                  <td>{formatStamp(row.updatedAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
