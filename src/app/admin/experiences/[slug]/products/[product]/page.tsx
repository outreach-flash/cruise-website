import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ButtonLink } from "@/components/base/buttons/button";
import { RiExternalLinkLine } from "@remixicon/react";
import { PRODUCT_FORM_FIELDS } from "@/lib/admin/product-form";
import { requireAbility } from "@/lib/auth/dal";
import { getAdminProduct } from "@/lib/data/experiences";
import { getMediaLibrary, mediaUploadsEnabled } from "@/lib/data/media";
import { BackLink } from "../../../../BackLink";
import { Card, LOADING, formatStamp } from "../../../../components";
import { DeleteConfirm } from "../../../../DeleteConfirm";
import { FeaturedSwitch } from "../../FeaturedSwitch";
import { LiveSwitch } from "../../LiveSwitch";
import { deleteProduct, restoreProduct, setProductEnabled, setProductFeatured, updateProduct } from "./actions";
import { MediaProvider } from "./controls";
import { ProductForm } from "./ProductForm";

export const metadata: Metadata = { title: "Product" };

// Admin edit screens may block on the session and the slugs (no static shell per product).
export const instant = false;

export default function EditProductPage({ params }: PageProps<"/admin/experiences/[slug]/products/[product]">) {
  return (
    <>
      <Suspense fallback={LOADING}>
        <Editor params={params} />
      </Suspense>
    </>
  );
}

const rise = (i: number) => ({ "--i": i }) as CSSProperties;

async function Editor({ params }: Pick<PageProps<"/admin/experiences/[slug]/products/[product]">, "params">) {
  const { ability } = await requireAbility("update", "Product");
  const { slug: experience, product } = await params;
  const record = await getAdminProduct(product);
  if (!record || record.experienceSlug !== experience) notFound();
  const [media, uploads] = await Promise.all([getMediaLibrary(), mediaUploadsEnabled()]);
  const editable = PRODUCT_FORM_FIELDS.filter((field) => ability.can("update", "Product", field));

  return (
    <>
      <BackLink href={`/admin/experiences/${experience}`} parent="Experience" />
      <header className="adm-xhead adm-rise" style={rise(0)}>
        <div className="min-w-0">
          <h1 className="m-0 text-title-1-medium text-text-primary">{record.title || "Untitled product"}</h1>
          <p className="m-0 mt-1 text-body-regular text-text-secondary">
            {record.company} · {record.own ? "Own" : "Partner"} · Updated {formatStamp(record.updatedAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* slugs are bound here on the server; the client never supplies which product to change. */}
          <FeaturedSwitch featured={record.featured} canEdit={ability.can("update", "Product", "featured")} onChange={setProductFeatured.bind(null, experience, product)} />
          <LiveSwitch enabled={record.enabled} canEdit={ability.can("update", "Product", "enabled")} onChange={setProductEnabled.bind(null, experience, product)} />
          <ButtonLink variant="secondary" href={`/experiences/${experience}/${product}`} trailingIcon={RiExternalLinkLine}>
            View public page
          </ButtonLink>
        </div>
      </header>

      <Card title="Details" className="adm-rise mt-4">
        <MediaProvider media={media} uploads={uploads} mainImage={record.image}>
          <ProductForm record={record} editable={editable} action={updateProduct.bind(null, experience, product)} undo={restoreProduct.bind(null, experience, product)} />
        </MediaProvider>
      </Card>

      {ability.can("manage", "Product") && (
        <Card title="Delete" className="adm-rise mt-4">
          <DeleteConfirm
            className="adm-card-body grid gap-2"
            label="Delete product"
            question="Delete this product? It disappears from the site and the admin. Existing bookings stay."
            action={deleteProduct.bind(null, experience, product)}
            redirectTo={`/admin/experiences/${experience}`}
          />
        </Card>
      )}
    </>
  );
}
