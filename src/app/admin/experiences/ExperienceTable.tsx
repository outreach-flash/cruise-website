"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { RiArrowDownLine, RiArrowUpLine, RiErrorWarningFill } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Table, TableBody, TableCell as Cell, TableColumn as Column, TableHeader, TableRow as Row } from "@/components/base/table/table";
import { Badge } from "../components";
import { DeleteConfirm } from "../DeleteConfirm";
import { deleteExperience, moveExperience } from "./[slug]/actions";

export type ExperienceRow = { slug: string; title: string; tripType: string; enabled: boolean; products: number; warnings: string[]; updated: string };

/** React Aria tables render no columns from a server component, so this one is client-side. The title opens the editor. */
export function ExperienceTable({ rows, canManage }: { rows: ExperienceRow[]; canManage: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const move = (slug: string, dir: "up" | "down") =>
    start(async () => {
      const res = await moveExperience(slug, dir);
      setError(res.ok ? "" : (res.message ?? "Could not move it."));
    });

  return (
    <>
      <Table aria-label="Experiences">
        <TableHeader>
          <Column isRowHeader>Experience</Column>
          <Column>Status</Column>
          <Column className="text-end">Products</Column>
          <Column>Health</Column>
          <Column>Last updated</Column>
          {canManage && <Column className="text-end">Order and delete</Column>}
        </TableHeader>
        <TableBody>
          {rows.map((row, i) => (
            <Row key={row.slug} id={row.slug}>
              <Cell>
                <Link href={`/admin/experiences/${row.slug}`} className="block text-body-medium text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring">
                  {row.title || "Untitled experience"}
                </Link>
                <span className="block text-caption-1-medium text-text-tertiary">{row.tripType}</span>
              </Cell>
              <Cell>
                <Badge tone={row.enabled ? "on" : "off"} />
              </Cell>
              <Cell className="text-end tabular-nums">{row.products}</Cell>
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
              <Cell className="text-body-regular text-text-secondary">{row.updated}</Cell>
              {canManage && (
                <Cell>
                  <div className="flex items-start justify-end gap-1">
                    <Button variant="ghost" size="small" iconOnly leadingIcon={RiArrowUpLine} aria-label={`Move ${row.title} up`} disabled={pending || i === 0} onClick={() => move(row.slug, "up")} />
                    <Button variant="ghost" size="small" iconOnly leadingIcon={RiArrowDownLine} aria-label={`Move ${row.title} down`} disabled={pending || i === rows.length - 1} onClick={() => move(row.slug, "down")} />
                    <DeleteConfirm
                      size="small"
                      className="grid max-w-56 justify-items-end gap-2"
                      label="Delete"
                      question={`Delete ${row.title || "this experience"} and its ${row.products} ${row.products === 1 ? "product" : "products"}?`}
                      action={deleteExperience.bind(null, row.slug)}
                    />
                  </div>
                </Cell>
              )}
            </Row>
          ))}
        </TableBody>
      </Table>
      {error && (
        <p role="alert" className="m-0 px-5 py-3 text-caption-1-medium text-text-error-primary">
          {error}
        </p>
      )}
    </>
  );
}
