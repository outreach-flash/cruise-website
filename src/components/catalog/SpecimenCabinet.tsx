import clsx from "clsx";
import type { CatalogEntry } from "@/lib/catalog";
import { SpecimenCard } from "./SpecimenCard";

// Static class names so Tailwind sees them; desktop columns = min(products, 4).
const DESKTOP_COLS = ["", "lg:grid-cols-1", "lg:grid-cols-2", "lg:grid-cols-3", "lg:grid-cols-4"];

/** "Tactile Specimens": one experience's products as specimen trays. Shared by the pop-over and the full page. */
export function SpecimenCabinet({ entry, headingId }: { entry: CatalogEntry; headingId: string }) {
  const { experience, products } = entry;
  return (
    <div>
      <header className="mb-[clamp(20px,4dvh,44px)] grid gap-x-10 gap-y-3 border-b border-mist pb-[clamp(16px,3dvh,32px)] md:grid-cols-[1fr_minmax(0,420px)] md:items-end">
        <div>
          <p className="eyebrow mb-3 text-copper-deep">
            Tactile Specimens · {String(products.length).padStart(2, "0")} on the tray
          </p>
          <h1 id={headingId} className="display-heading m-0 text-[clamp(44px,6vw,88px)]">
            {experience.title}
          </h1>
        </div>
        <div>
          <p className="micro mb-2 text-ink-700">{experience.tripType}</p>
          <p className="m-0 text-[15px] leading-relaxed text-ink-700">{experience.description}</p>
        </div>
      </header>
      <ul role="list" className={clsx("m-0 grid list-none grid-cols-1 gap-[clamp(14px,2vw,24px)] p-0 sm:grid-cols-2", DESKTOP_COLS[Math.min(products.length, 4)])}>
        {products.map((product, i) => (
          <li key={product.slug}>
            <SpecimenCard product={product} href={`/experiences/${experience.slug}/${product.slug}`} position={i} />
          </li>
        ))}
      </ul>
    </div>
  );
}
