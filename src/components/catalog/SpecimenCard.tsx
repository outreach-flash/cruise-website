import clsx from "clsx";
import Link from "next/link";
import { formatFromPrice } from "@/lib/booking/format";
import { specimenCode, type GuestProduct } from "@/lib/catalog";
import { SpecimenPhoto } from "./SpecimenPhoto";

const RIVET = "absolute top-2.5 size-1.5 rounded-full bg-brass shadow-[inset_0_-1px_1px_rgba(5,20,28,.35),0_1px_0_rgba(255,255,255,.6)]";

/** One specimen tray: the whole card is a single link to the product's booking page. Never renders company/own. */
export function SpecimenCard({ product, href, position }: { product: GuestProduct; href: string; position: number }) {
  const price = formatFromPrice(product);
  return (
    <Link
      href={href}
      className="group relative flex h-full flex-col border border-mist bg-paper px-4 pb-4 pt-6 shadow-[0_1px_2px_rgba(5,20,28,.06),0_8px_20px_-14px_rgba(5,20,28,.25)] transition-[translate,box-shadow,border-color] duration-[320ms] ease-waterline hover:border-copper hover:shadow-[0_2px_4px_rgba(5,20,28,.06),0_22px_40px_-18px_rgba(5,20,28,.4)] focus-visible:border-copper motion-safe:hover:-translate-y-[5px] motion-safe:focus-visible:-translate-y-[5px]"
    >
      <span aria-hidden="true" className={clsx(RIVET, "left-2.5")} />
      <span aria-hidden="true" className={clsx(RIVET, "right-2.5")} />

      <p className="micro mb-3 tabular-nums text-copper-deep">
        {specimenCode(position)} · SPECIMEN {String(position + 1).padStart(2, "0")}
      </p>

      <div className="relative mb-4 aspect-[4/3] overflow-hidden border border-mist bg-paper-blue">
        <SpecimenPhoto image={product.image} sizes="(min-width: 1024px) 25vw, (min-width: 640px) 45vw, 90vw" />
        {product.featured && (
          <span className="micro absolute left-3 top-3 border border-copper-deep/50 bg-brass px-2.5 py-1 font-semibold tracking-[0.24em] text-ink-950 shadow-[inset_0_1px_0_rgba(255,255,255,.5),inset_0_-1px_0_rgba(5,20,28,.25),0_2px_6px_rgba(5,20,28,.3)] [text-shadow:0_1px_0_rgba(255,255,255,.4)]">
            Featured
          </span>
        )}
      </div>

      <h2 className="mb-1 font-display text-[clamp(24px,2.2vw,30px)] font-normal leading-tight">{product.title}</h2>
      <p className="micro mb-3 text-ink-700">{product.tripType}</p>
      <p className="mb-4 line-clamp-2 text-[14px] leading-relaxed text-ink-700">{product.description}</p>

      <div className="mt-auto flex items-end justify-between gap-4 border-t border-mist pt-3">
        <p className="m-0 text-[13px] leading-tight">
          <span className="micro mr-1.5 text-ink-700">{price.label}</span>
          <span className="text-[16px] tabular-nums">{price.value}</span>
          {price.suffix && <small className="ml-1 text-[10px] text-ink-700">{price.suffix}</small>}
        </p>
        <span className="whitespace-nowrap text-[12px] tracking-[0.04em] transition-colors duration-200 group-hover:text-copper-deep group-focus-visible:text-copper-deep">
          Inspect <span aria-hidden="true">→</span>
        </span>
      </div>
    </Link>
  );
}
