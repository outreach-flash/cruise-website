"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Textarea } from "@/components/base/textarea/textarea";
import { toast } from "@/components/base/toast/toast";
import type { ExperienceRecord, ImageAsset } from "@/content/types";
import { images } from "@/content/images";
import { useHydrated } from "@/lib/useHydrated";
import type { UpdateState } from "./actions";
import { Err, MainPhoto } from "./products/[product]/controls";

const imageKey = (img: ImageAsset) => Object.entries(images).find(([, lib]) => lib.src === img.src)?.[0] ?? "";

type Props = {
  record: ExperienceRecord;
  editable: readonly string[];
  action: (prev: UpdateState, form: FormData) => Promise<UpdateState>;
  undo: (previous: Record<string, unknown>) => Promise<UpdateState>;
};

/** The group's own copy: home card and Voyage chapter. Saved as one form; Undo restores the previous values. */
export function GroupForm({ record, editable, action, undo }: Props) {
  const [result, setResult] = useState<UpdateState>();
  const [pending, start] = useTransition();
  const [epoch, setEpoch] = useState(0);
  const hydrated = useHydrated();
  const can = (f: string) => editable.includes(f);
  const err = (name: string) => result?.errors?.[name];

  const revert = (previous: Record<string, unknown>) =>
    start(async () => {
      const r = await undo(previous);
      setResult(undefined);
      setEpoch((n) => n + 1); // remount so the inputs show the restored values
      if (r?.ok) toast.success("Reverted.");
      else toast.error(r?.message ?? "Could not undo.");
    });

  const field = (name: string, label: string, value: string, o: { rows?: number; hint?: string; editable?: boolean } = {}) => {
    const shared = { name, label, defaultValue: value, isDisabled: !(o.editable ?? can(name)), isInvalid: !!err(name), hint: err(name) ?? o.hint };
    return o.rows ? <Textarea {...shared} rows={o.rows} /> : <Input {...shared} />;
  };

  return (
    <form
      key={`${record.updatedAt}:${epoch}`}
      noValidate
      className="adm-card-body grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        start(async () => {
          const r = await action(undefined, data);
          setResult(r);
          if (r?.ok && r.changed?.length) {
            toast.success(`Saved ${r.changed.length} ${r.changed.length === 1 ? "field" : "fields"}.`, {
              actions: [{ label: "Undo", onClick: () => revert(r.previous ?? {}) }],
            });
          } else if (r && !r.ok) toast.error(r.message ?? "Could not save.");
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {field("title", "Title", record.title)}
        {field("tripType", "Subtitle", record.tripType, { hint: "e.g. Private Yachts" })}
        {field("shortName", "Short name", record.shortName, { hint: "Label in the chapter nav" })}
        {field("index", "Index", record.index, { hint: "e.g. 01" })}
        {field("time", "Time", record.time, { hint: "Shown on the home card" })}
        {field("meta", "Card meta", record.meta, { hint: "e.g. Port Vell · 2 hours" })}
      </div>
      {field("description", "Card description", record.description, { rows: 3 })}
      <div className="grid gap-4 sm:grid-cols-2">
        {field("chapter.headline1", "Chapter headline, line 1", record.chapter.headline[0], { editable: can("chapter") })}
        {field("chapter.headline2", "Chapter headline, line 2", record.chapter.headline[1], { editable: can("chapter") })}
      </div>
      {field("chapter.copy", "Chapter copy", record.chapter.copy, { rows: 3, editable: can("chapter") })}
      {field("chapter.cta", "Chapter button text", record.chapter.cta, { editable: can("chapter") })}
      <MainPhoto defaultKey={imageKey(record.image)} defaultAlt={record.image.alt} disabled={!can("image")} error={err("image.src") ?? err("image.alt") ?? err("image")} />
      <Err>{err("chapter.headline")}</Err>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending || !hydrated}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        {result && (
          <p role={result.ok ? "status" : "alert"} className={result.ok ? "m-0 text-caption-1-medium text-text-secondary" : "m-0 text-caption-1-medium text-text-error-primary"}>
            {result.message}
          </p>
        )}
      </div>
    </form>
  );
}
