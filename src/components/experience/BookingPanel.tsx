import Link from "next/link";
import type { Experience } from "@/content/types";
import { formatFromPrice } from "@/lib/booking/format";

/** PRD §3 desktop booking panel — sticky beside the long-form content. */
export function BookingPanel({ experience }: { experience: Experience }) {
  const price = formatFromPrice(experience);
  const isQuote = experience.bookingMode === "quote";

  return (
    <aside aria-label="Book this experience" className="hidden lg:block">
      <div className="sticky top-[calc(var(--header-h)*0.82+clamp(16px,4dvh,48px))] mt-[calc(var(--header-h)+clamp(16px,4dvh,48px))] bg-paper-blue p-[clamp(20px,3.5dvh,34px)]">
        <p className="eyebrow text-ink-700">Book this experience</p>
        <h2 className="mb-1 mt-3 font-display text-[34px] font-normal leading-none">{experience.title}</h2>
        <p className="micro mb-5 text-ink-700">{experience.duration}</p>

        <p className="m-0 border-t border-mist pt-4 font-display text-[30px] leading-tight">
          <span className="mb-1 block font-body text-[8px] uppercase tracking-[0.13em] text-ink-700">{price.label}</span>
          {price.value} {price.suffix && <small className="font-body text-[10px]">{price.suffix}</small>}
        </p>
        <p className="mb-5 mt-2 text-[12px] leading-relaxed text-ink-700">
          {isQuote
            ? "Priced per charter. Send your preferred date and party size — the operator replies with a quote and a secure payment link."
            : "Choose your date and options, then pay securely to confirm."}
        </p>

        <Link href={`/book?experience=${experience.slug}`} className="primary-button w-full">
          {isQuote ? "Request a quote" : "Book now"} <span aria-hidden="true">→</span>
        </Link>

        <ul className="mb-0 mt-5 list-none space-y-1.5 p-0 text-[11px] text-ink-700">
          <li>· {experience.highlight}</li>
          <li>· {experience.policies[0]}</li>
        </ul>
      </div>
    </aside>
  );
}
