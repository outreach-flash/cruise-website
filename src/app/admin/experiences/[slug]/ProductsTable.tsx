"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { RiArrowDownLine, RiArrowUpLine, RiErrorWarningFill } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Switch } from "@/components/base/switch/switch";
import { Table, TableBody, TableCell as Cell, TableColumn as Column, TableHeader, TableRow as Row } from "@/components/base/table/table";
import { toast } from "@/components/base/toast/toast";
import { Badge } from "../../components";
import { DeleteConfirm } from "../../DeleteConfirm";
import { FeaturedSwitch } from "./FeaturedSwitch";
import { deleteProduct, moveProduct, setProductEnabled, setProductFeatured } from "./products/[product]/actions";

export type ProductRow = {
  slug: string; title: string; company: string; own: boolean; featured: boolean; enabled: boolean; from: string; warnings: string[];
};

/** Row Live switch: a bare switch that saves straight away. */
function RowLive({ experience, row, canManage }: { experience: string; row: ProductRow; canManage: boolean }) {
  const [on, setOn] = useState(row.enabled);
  const [pending, start] = useTransition();
  const set = (next: boolean) => {
    setOn(next);
    start(async () => {
      const res = await setProductEnabled(experience, row.slug, next);
      if (!res?.ok) {
        setOn(!next);
        toast.error(res?.message ?? "Could not change visibility.");
      }
    });
  };
  return <Switch aria-label={`${row.title || "Product"} is live`} isSelected={on} onChange={set} isDisabled={!canManage || pending} />;
}

/** React Aria tables render no columns from a server component, so this one is client-side. The title opens the editor. */
export function ProductsTable({ experience, rows, canManage }: { experience: string; rows: ProductRow[]; canManage: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const move = (slug: string, dir: "up" | "down") =>
    start(async () => {
      const res = await moveProduct(experience, slug, dir);
      setError(res.ok ? "" : (res.message ?? "Could not move it."));
    });

  return (
    <>
      <Table aria-label="Products">
        <TableHeader>
          <Column isRowHeader>Product</Column>
          <Column>Company</Column>
          <Column>Run by</Column>
          <Column>Featured</Column>
          <Column>Live</Column>
          <Column>From</Column>
          <Column>Health</Column>
          {canManage && <Column className="text-end">Order and delete</Column>}
        </TableHeader>
        <TableBody renderEmptyState={() => <p className="m-0 p-5 text-body-regular text-text-secondary">No products yet.</p>}>
          {rows.map((row, i) => (
            <Row key={row.slug} id={row.slug}>
              <Cell>
                <Link href={`/admin/experiences/${experience}/products/${row.slug}`} className="block text-body-medium text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring">
                  {row.title || "Untitled product"}
                </Link>
              </Cell>
              <Cell className="text-body-regular text-text-secondary">{row.company}</Cell>
              <Cell>
                <Badge tone={row.own ? "on" : "off"}>{row.own ? "Own" : "Partner"}</Badge>
              </Cell>
              <Cell>
                <FeaturedSwitch compact label={`${row.title || "Product"} is featured`} featured={row.featured} canEdit={canManage} onChange={setProductFeatured.bind(null, experience, row.slug)} />
              </Cell>
              <Cell>
                <RowLive experience={experience} row={row} canManage={canManage} />
              </Cell>
              <Cell className="text-body-regular text-text-secondary">{row.from}</Cell>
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
              {canManage && (
                <Cell>
                  <div className="flex items-start justify-end gap-1">
                    <Button variant="ghost" size="small" iconOnly leadingIcon={RiArrowUpLine} aria-label={`Move ${row.title} up`} disabled={pending || i === 0} onClick={() => move(row.slug, "up")} />
                    <Button variant="ghost" size="small" iconOnly leadingIcon={RiArrowDownLine} aria-label={`Move ${row.title} down`} disabled={pending || i === rows.length - 1} onClick={() => move(row.slug, "down")} />
                    <DeleteConfirm
                      size="small"
                      className="grid max-w-56 justify-items-end gap-2"
                      label="Delete"
                      question={`Delete ${row.title || "this product"}? It disappears from the site and the admin. Existing bookings stay.`}
                      action={deleteProduct.bind(null, experience, row.slug)}
                    />
                  </div>
                </Cell>
              )}
            </Row>
          ))}
        </TableBody>
      </Table>
      <p className="m-0 px-5 py-3 text-body-2-regular text-text-tertiary">Featured products show first on the site, then your own, then this order.</p>
      {error && (
        <p role="alert" className="m-0 px-5 py-3 text-caption-1-medium text-text-error-primary">
          {error}
        </p>
      )}
    </>
  );
}
