import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EXPERIENCE_FORM_FIELDS } from "@/lib/admin/experience-form";
import { requireAbility } from "@/lib/auth/dal";
import { getExperience } from "@/lib/data/experiences";
import { updateExperience } from "./actions";
import { ExperienceForm } from "./ExperienceForm";

export const metadata: Metadata = { title: "Edit experience" };

// Admin edit screens may block on the session and the slug (no static shell per experience).
export const instant = false;

export default function EditExperiencePage({ params }: PageProps<"/admin/experiences/[slug]">) {
  return (
    <section>
      <Link href="/admin/experiences" className="text-link text-[14px]">
        ← All experiences
      </Link>
      <Suspense fallback={<p className="mt-6 text-[14px] text-ink-700">Loading…</p>}>
        <Editor params={params} />
      </Suspense>
    </section>
  );
}

async function Editor({ params }: Pick<PageProps<"/admin/experiences/[slug]">, "params">) {
  const { ability } = await requireAbility("update", "Experience");
  const { slug } = await params;
  const record = await getExperience(slug, { includeDisabled: true });
  if (!record) notFound();
  const editable = EXPERIENCE_FORM_FIELDS.filter((field) => ability.can("update", "Experience", field));
  return (
    <>
      <h1 className="mt-4 mb-2 font-display text-[40px] leading-none">{record.title}</h1>
      <p className="mb-8 text-[13px] text-ink-700">
        Last updated {record.updatedAt.slice(0, 16).replace("T", " ")} UTC · <Link href={`/experiences/${slug}`} className="text-link">View page</Link>
      </p>
      {/* slug is bound here on the server; the client never supplies which experience to update. */}
      <ExperienceForm record={record} editable={editable} action={updateExperience.bind(null, slug)} />
    </>
  );
}
