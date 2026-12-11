import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EXPERIENCE_FORM_FIELDS } from "@/lib/admin/experience-form";
import { requireAbility } from "@/lib/auth/dal";
import { getExperience } from "@/lib/data/experiences";
import { updateExperience } from "./actions";
import { PageHeader, formatStamp } from "../../components";
import { ExperienceForm } from "./ExperienceForm";

export const metadata: Metadata = { title: "Edit experience" };

// Admin edit screens may block on the session and the slug (no static shell per experience).
export const instant = false;

export default function EditExperiencePage({ params }: PageProps<"/admin/experiences/[slug]">) {
  return (
    <>
      <Link href="/admin/experiences" className="text-link mb-4 inline-block">
        ← All experiences
      </Link>
      <Suspense fallback={<p className="m-0 p-6 text-ink-700">Loading…</p>}>
        <Editor params={params} />
      </Suspense>
    </>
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
      <PageHeader
        title={record.title}
        description={`Last updated ${formatStamp(record.updatedAt)}`}
        actions={<Link href={`/experiences/${slug}`} className="ghost-button">View public page</Link>}
      />
      {/* slug is bound here on the server; the client never supplies which experience to update. */}
      <ExperienceForm record={record} editable={editable} action={updateExperience.bind(null, slug)} />
    </>
  );
}
