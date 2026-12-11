import Link from "next/link";
import { Section } from "@/components/layout/Section";

export default function NotFound() {
  return (
    <Section className="flex flex-col justify-center bg-ink-950 text-white section-pad pt-header">
      <p className="eyebrow mb-6 text-white/70">404 · Off the chart</p>
      <h1 className="display-heading mb-10 text-[clamp(56px,min(9vw,14dvh),140px)]">
        Lost at
        <br />
        <em>sea.</em>
      </h1>
      <Link href="/" className="text-link self-start text-white hover:text-brass">
        Back to the waterline <span aria-hidden="true">→</span>
      </Link>
    </Section>
  );
}
