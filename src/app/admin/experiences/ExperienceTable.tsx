"use client";

import { RiErrorWarningFill } from "@remixicon/react";
import { Table, TableBody, TableCell as Cell, TableColumn as Column, TableHeader, TableRow as Row } from "@/components/base/table/table";
import { Badge } from "../components";

export type ExperienceRow = { slug: string; title: string; tripType: string; enabled: boolean; warnings: string[]; price: string; updated: string };

/** React Aria tables render no columns from a server component, so this one is client-side; rows open the editor. */
export function ExperienceTable({ rows }: { rows: ExperienceRow[] }) {
  return (
    <Table aria-label="Experiences">
      <TableHeader>
        <Column isRowHeader>Experience</Column>
        <Column>Status</Column>
        <Column>Health</Column>
        <Column className="text-end">Price</Column>
        <Column>Last updated</Column>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <Row key={row.slug} id={row.slug} href={`/admin/experiences/${row.slug}`} className="cursor-pointer">
            <Cell>
              <span className="block text-body-medium text-text-primary">{row.title}</span>
              <span className="block text-caption-1-medium text-text-tertiary">{row.tripType}</span>
            </Cell>
            <Cell>
              <Badge tone={row.enabled ? "on" : "off"} />
            </Cell>
            <Cell>
              {row.warnings.length === 0 ? (
                <span className="text-body-regular text-text-tertiary">OK</span>
              ) : (
                <span className="grid gap-1">
                  {row.warnings.map((w) => (
                    <span key={w} className="inline-flex items-center gap-1 text-caption-1-medium text-status-orange-text">
                      <RiErrorWarningFill className="size-3.5 shrink-0" aria-hidden />
                      {w}
                    </span>
                  ))}
                </span>
              )}
            </Cell>
            <Cell className="text-end tabular-nums">{row.price}</Cell>
            <Cell className="text-body-regular text-text-secondary">{row.updated}</Cell>
          </Row>
        ))}
      </TableBody>
    </Table>
  );
}
