import type { Metadata } from "next";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { user } from "@/db/schema";
import { SetupForm } from "./SetupForm";

export const metadata: Metadata = { title: "Owner setup" };

export default function SetupPage() {
  return (
    <Suspense fallback={null}>
      <Setup />
    </Suspense>
  );
}

/** Open only while SETUP_TOKEN is set and no user exists. The action re-checks both. */
async function Setup() {
  await connection();
  const { env } = await getCloudflareContext({ async: true });
  if (!env.SETUP_TOKEN) notFound();
  const [existing] = await (await getDb()).select({ id: user.id }).from(user).limit(1);
  if (existing) notFound();
  return (
    <section className="mx-auto mt-[8vh] max-w-[420px]">
      <p className="mb-6 text-center font-display text-[26px] leading-none">The Waterline</p>
      <div className="adm-card p-8">
        <h1 className="m-0 mb-1 text-[22px]">Owner setup</h1>
        <p className="m-0 mb-6 text-ink-700">Create the first owner account. This page closes once it exists.</p>
        <SetupForm />
      </div>
    </section>
  );
}
