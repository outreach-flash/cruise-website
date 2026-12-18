"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Focusable } from "react-aria-components";
import { RiAddLine, RiArrowDownLine, RiArrowUpLine, RiErrorWarningFill } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Switch } from "@/components/base/switch/switch";
import { Table, TableBody, TableCell as Cell, TableColumn as Column, TableHeader, TableRow as Row } from "@/components/base/table/table";
import { toast } from "@/components/base/toast/toast";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import type { ProductRecord } from "@/content/types";
import { ProductDialog } from "./ProductDialog";
import { Badge } from "../../components";
import { DeleteConfirm } from "../../DeleteConfirm";
import { FeaturedSwitch } from "./FeaturedSwitch";
import { deleteProduct, moveProduct, setProductEnabled, setProductFeatured } from "./products/[product]/actions";

export type ProductRow = {
  slug: string; title: string; company: string; own: boolean; featured: boolean; enabled: boolean; from: string; warnings: string[];
  /** What still stops it going live, as labels; empty when complete. */
  missing: string[];
};

/** Row Live switch: saves straight away, except that switching on an incomplete product opens the finish dialog. */
function RowLive({ experience, row, canManage, onFinish }: { experience: string; row: ProductRow; canManage: boolean; onFinish: () => void }) {
  const [on, setOn] = useState(row.enabled);
  const [pending, start] = useTransition();
  const set = (next: boolean) => {
    if (next && row.missing.length) return onFinish();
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
/** "3 missing", with the list on hover or focus. Pressing it opens the finish dialog. */
function MissingChip({ row, canManage, onFinish }: { row: ProductRow; canManage: boolean; onFinish: () => void }) {
  const n = row.missing.length;
  return (
    <TooltipTrigger delay={200}>
      <Focusable>
        <button
          type="button"
          disabled={!canManage}
          onClick={onFinish}
          aria-label={`${n} missing before it can go live: ${row.missing.join(", ")}.${canManage ? " Finish it." : ""}`}
          className="inline-flex items-center gap-1 rounded-full bg-status-orange-background px-2 py-0.5 text-caption-1-semibold text-status-orange-text outline-none enabled:cursor-pointer focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        >
          <RiErrorWarningFill className="size-3.5 shrink-0" aria-hidden />
          {n} missing
        </button>
      </Focusable>
      <Tooltip>Missing: {row.missing.join(", ")}</Tooltip>
    </TooltipTrigger>
  );
}

export function ProductsTable({ experience, rows, products, canManage }: { experience: string; rows: ProductRow[]; products: ProductRecord[]; canManage: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  // `open` apart from `finish`: the dialog keeps its product while it animates closed.
  const [dialog, setDialog] = useState<{ open: boolean; finish?: ProductRecord }>({ open: false });
  const [fresh, setFresh] = useState("");
  const finish = (slug: string) => setDialog({ open: true, finish: products.find((p) => p.slug === slug) });
  // The new row's highlight lasts about two seconds.
  useEffect(() => {
    if (!fresh) return;
    const t = window.setTimeout(() => setFresh(""), 2200);
    return () => window.clearTimeout(t);
  }, [fresh]);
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
            <Row key={row.slug} id={row.slug} className={row.slug === fresh ? "adm-fresh" : undefined}>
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
                {/* Keyed by state: after a refresh the switch starts from the stored value again. */}
                <RowLive key={String(row.enabled)} experience={experience} row={row} canManage={canManage} onFinish={() => finish(row.slug)} />
              </Cell>
              <Cell className="text-body-regular text-text-secondary">{row.from}</Cell>
              <Cell>
                {row.missing.length === 0 && row.warnings.length === 0 ? (
                  <span className="text-body-regular text-text-tertiary">OK</span>
                ) : (
                  <span className="grid justify-items-start gap-1">
                    {row.missing.length > 0 && <MissingChip row={row} canManage={canManage} onFinish={() => finish(row.slug)} />}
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
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <p className="m-0 text-body-2-regular text-text-tertiary">Featured products show first on the site, then your own, then this order.</p>
        {canManage && (
          <Button leadingIcon={RiAddLine} onClick={() => setDialog({ open: true })}>
            Add product
          </Button>
        )}
      </div>
      {canManage && (
        <ProductDialog
          experience={experience}
          products={products}
          finish={dialog.finish}
          isOpen={dialog.open}
          onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
          onDone={({ slug, title, live }) => {
            setDialog((d) => ({ ...d, open: false }));
            setFresh(slug);
            router.refresh();
            toast.success(dialog.finish ? `${title} is live.` : `Added ${title}${live ? "" : ", hidden"}.`);
          }}
        />
      )}
      {error && (
        <p role="alert" className="m-0 px-5 py-3 text-caption-1-medium text-text-error-primary">
          {error}
        </p>
      )}
    </>
  );
}
