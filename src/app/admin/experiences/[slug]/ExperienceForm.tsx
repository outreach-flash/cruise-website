"use client";

import { startTransition, useActionState, type ReactElement } from "react";
import { Field } from "@/components/forms/Field";
import { images } from "@/content/images";
import type { Choice, ExperienceRecord, ImageAsset } from "@/content/types";
import type { UpdateState } from "./actions";

type Props = {
  record: ExperienceRecord;
  editable: string[];
  action: (prev: UpdateState, form: FormData) => Promise<UpdateState>;
};

const imageKey = (img: ImageAsset) => Object.entries(images).find(([, lib]) => lib.src === img.src)?.[0] ?? "";
const EMPTY_ROWS = 2;

export function ExperienceForm({ record, editable, action }: Props) {
  const [state, run, pending] = useActionState(action, undefined);
  const can = (field: string) => editable.includes(field);
  const err = (name: string) => state?.errors?.[name];

  // Controls for fields the user may not update are disabled, so the browser never submits them.
  const text = (name: keyof ExperienceRecord & string, label: string, multiline = false) => (
    <Field label={label} htmlFor={`f-${name}`} error={err(name)}>
      {multiline ? (
        <textarea id={`f-${name}`} name={name} rows={3} defaultValue={String(record[name])} disabled={!can(name)} className="field-input" />
      ) : (
        <input id={`f-${name}`} name={name} defaultValue={String(record[name])} disabled={!can(name)} className="field-input" />
      )}
    </Field>
  );
  const sub = (field: string, name: string, label: string, value: string | number, input: Partial<ReactElement["props"]> = {}) => (
    <Field label={label} htmlFor={`f-${name}`} error={err(name)}>
      <input id={`f-${name}`} name={name} defaultValue={value} disabled={!can(field)} className="field-input" {...input} />
    </Field>
  );
  const lines = (field: string, name: string, label: string, value: string[], hint?: string, rows = 4) => (
    <Field label={label} htmlFor={`f-${name}`} error={err(name)} hint={hint}>
      <textarea id={`f-${name}`} name={name} rows={rows} defaultValue={value.join("\n")} disabled={!can(field)} className="field-input" />
    </Field>
  );
  const choices = (group: string, label: string, rows: Choice[] = []) => (
    <fieldset className="grid gap-2" disabled={!can("options")}>
      <legend className="field-label mb-2">{label}</legend>
      {err(group) && <p className="m-0 text-[12px] text-error">{err(group)}</p>}
      <div className="grid grid-cols-[1fr_2fr_2fr_1fr_1fr] gap-2 text-[11px] text-ink-700">
        <span>Id</span><span>Label</span><span>Description</span><span>Price</span><span>Unit</span>
      </div>
      {[...rows, ...Array<undefined>(EMPTY_ROWS).fill(undefined)].map((row, i) => (
        <div key={i} className="grid grid-cols-[1fr_2fr_2fr_1fr_1fr] gap-2">
          <input aria-label={`${label} ${i + 1} id`} name={`${group}.id`} defaultValue={row?.id} className="field-input" />
          <input aria-label={`${label} ${i + 1} label`} name={`${group}.label`} defaultValue={row?.label} className="field-input" />
          <input aria-label={`${label} ${i + 1} description`} name={`${group}.description`} defaultValue={row?.description} className="field-input" />
          <input aria-label={`${label} ${i + 1} price`} name={`${group}.price`} type="number" min={0} step="any" defaultValue={row?.price} className="field-input" />
          <select aria-label={`${label} ${i + 1} unit`} name={`${group}.unit`} defaultValue={row?.unit ?? ""} className="field-input">
            <option value="">—</option>
            <option value="per_guest">per guest</option>
            <option value="per_booking">per booking</option>
          </select>
        </div>
      ))}
    </fieldset>
  );

  const { options } = record;
  return (
    <form
      // `action` keeps the form working without JS; with JS, onSubmit runs it without React's automatic form reset,
      // so a rejected save keeps what was typed.
      action={run}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => run(data));
      }}
      className="grid gap-10"
    >
      {state?.message && (
        <div role={state.ok ? "status" : "alert"} className={state.ok ? "text-[14px] text-ink-950" : "text-[14px] text-error"}>
          <p className="m-0">{state.message}</p>
          {state.errors && (
            <ul className="m-0 mt-2 list-disc pl-5 text-[13px]">
              {Object.entries(state.errors).map(([key, message]) => (
                <li key={key}>
                  {key}: {message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <fieldset className="grid gap-5">
        <legend className="mb-4 font-display text-[24px]">Content</legend>
        {text("title", "Title")}
        {text("tripType", "Trip type")}
        {text("shortName", "Short name")}
        {text("time", "Time (card)")}
        {text("meta", "Meta line")}
        {text("description", "Description", true)}
        {text("location", "Location")}
        {text("duration", "Duration")}
        {text("highlight", "Highlight")}
        {text("overview", "Overview", true)}
        {lines("highlights", "highlights", "Highlights", record.highlights, "One per line.")}
        {lines("inclusions", "inclusions", "Inclusions", record.inclusions, "One per line.")}
        {lines("exclusions", "exclusions", "Exclusions", record.exclusions, "One per line.")}
        {lines("policies", "policies", "Policies", record.policies, "One per line.")}
        {lines("schedule", "schedule", "Schedule", record.schedule.map((s) => `${s.time} — ${s.label}`), "One per line: 18:30 — Boarding")}
        {sub("chapter", "chapter.headline1", "Chapter headline, line 1", record.chapter.headline[0])}
        {sub("chapter", "chapter.headline2", "Chapter headline, line 2", record.chapter.headline[1])}
        {sub("chapter", "chapter.copy", "Chapter copy", record.chapter.copy)}
        {sub("chapter", "chapter.cta", "Chapter button", record.chapter.cta)}
        {sub("meetingPoint", "meetingPoint.name", "Meeting point", record.meetingPoint.name)}
        {sub("meetingPoint", "meetingPoint.address", "Meeting point address", record.meetingPoint.address)}
        {sub("meetingPoint", "meetingPoint.instructions", "Meeting point instructions", record.meetingPoint.instructions)}
        <Field label="Main photo" htmlFor="f-image.key" error={err("image")}>
          <select id="f-image.key" name="image.key" defaultValue={imageKey(record.image)} disabled={!can("image")} className="field-input">
            {Object.entries(images).map(([key, img]) => (
              <option key={key} value={key}>
                {key} — {img.alt}
              </option>
            ))}
          </select>
        </Field>
        {sub("image", "image.alt", "Main photo alt text", record.image.alt)}
        {lines(
          "gallery",
          "gallery",
          "Gallery",
          record.gallery.map((img) => `${imageKey(img)} | ${img.alt}`),
          `One photo per line: key | alt text. Keys: ${Object.keys(images).join(", ")}.`,
        )}
      </fieldset>

      <fieldset className="grid gap-5">
        <legend className="mb-1 font-display text-[24px]">Availability and pricing</legend>
        <p className="m-0 text-[13px] text-ink-700">Owner only{can("options") ? "" : " — read-only for your role"}.</p>
        <Field label="Status" htmlFor="f-enabled" error={err("enabled")}>
          <select id="f-enabled" name="enabled" defaultValue={String(record.enabled)} disabled={!can("enabled")} className="field-input">
            <option value="true">On — bookable and listed</option>
            <option value="false">Off — hidden from the site</option>
          </select>
        </Field>
        {sub("bookingOpensOn", "bookingOpensOn", "Booking opens on", record.bookingOpensOn ?? "", { type: "date" })}
        {sub("bookingClosesOn", "bookingClosesOn", "Booking closes on", record.bookingClosesOn ?? "", { type: "date" })}
        {lines("blockedDates", "blockedDates", "Blocked dates", record.blockedDates, "One date per line: 2027-01-31")}
        {sub("price", "price.from", "Price from (USD)", record.price.from ?? "", { type: "number", min: 0, step: "any" })}
        <Field label="Price unit" htmlFor="f-price.unit" error={err("price.unit")}>
          <select id="f-price.unit" name="price.unit" defaultValue={record.price.unit} disabled={!can("price")} className="field-input">
            <option value="per_guest">per guest</option>
            <option value="per_charter">per charter</option>
            <option value="quote">quote</option>
          </select>
        </Field>
        <Field label="Booking mode" htmlFor="f-bookingMode" error={err("bookingMode")}>
          <select id="f-bookingMode" name="bookingMode" defaultValue={record.bookingMode} disabled={!can("bookingMode")} className="field-input">
            <option value="instant">instant</option>
            <option value="quote">quote</option>
          </select>
        </Field>
        {sub("options", "options.timeLabel", "Time label", options.timeLabel)}
        {lines("options", "options.times", "Times", options.times, "One per line: 18:30", 3)}
        {sub("options", "options.guests.min", "Guests min", options.guests.min, { type: "number", min: 1 })}
        {sub("options", "options.guests.max", "Guests max", options.guests.max, { type: "number", min: 1 })}
        {sub("options", "options.guests.label", "Guests label", options.guests.label)}
        {sub("options", "options.guests.note", "Guests note", options.guests.note ?? "")}
        {choices("options.durations", "Durations", options.durations)}
        {sub("options", "options.package.label", "Package label", options.package?.label ?? "")}
        {choices("options.package.choices", "Package choices", options.package?.choices)}
        {choices("options.extras", "Extras", options.extras)}
        <p className="m-0 text-[12px] text-ink-700">Clear a row&apos;s id and label to remove it. Clear the package label and choices to remove the package.</p>
      </fieldset>

      <button type="submit" disabled={pending} className="primary-button justify-self-start">
        {pending ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}
