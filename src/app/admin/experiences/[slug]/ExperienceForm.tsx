"use client";

import { startTransition, useActionState, useState, type ReactNode } from "react";
import { Field } from "@/components/forms/Field";
import { images } from "@/content/images";
import type { ExperienceRecord, ImageAsset } from "@/content/types";
import type { UpdateState } from "./actions";
import { AvailabilityCalendar, ChipInput, ChoiceCards, Err, GalleryPicker, ListEditor, MainPhoto, Money, ScheduleEditor, Segmented, Stepper, Switch } from "./controls";

type Props = {
  record: ExperienceRecord;
  editable: string[];
  action: (prev: UpdateState, form: FormData) => Promise<UpdateState>;
};

const imageKey = (img: ImageAsset) => Object.entries(images).find(([, lib]) => lib.src === img.src)?.[0] ?? "";

const SECTIONS = [
  ["basics", "Basics"], ["story", "Story"], ["included", "Included"], ["schedule", "Schedule"], ["meeting", "Meeting point"],
  ["photos", "Photos"], ["chapter", "Home page"], ["availability", "Availability"], ["pricing", "Pricing"], ["options", "Booking options"],
] as const;

function Section({ id, title, hint, children }: { id: string; title: string; hint: string; children: ReactNode }) {
  return (
    <section id={id} className="adm-card grid scroll-mt-6 content-start gap-5 p-6">
      <div>
        <h2 className="m-0 text-[17px]">{title}</h2>
        <p className="m-0 mt-1 text-ink-700">{hint}</p>
      </div>
      {children}
    </section>
  );
}

const Sub = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="grid content-start gap-2">
    <h3 className="m-0 text-[14px]">{title}</h3>
    {children}
  </div>
);

export function ExperienceForm({ record, editable, action }: Props) {
  const [state, run, pending] = useActionState(action, undefined);
  const can = (field: string) => editable.includes(field);
  const err = (name: string) => state?.errors?.[name];
  const { options } = record;
  const [unit, setUnit] = useState<string>(record.price.unit);

  // Controls for fields the user may not update are disabled, so the browser never submits them.
  const text = (name: keyof ExperienceRecord & string, label: string, hint?: string) => (
    <Field label={label} htmlFor={`f-${name}`} error={err(name)} hint={hint}>
      <input id={`f-${name}`} name={name} defaultValue={String(record[name])} disabled={!can(name)} className="field-input" />
    </Field>
  );
  const area = (name: keyof ExperienceRecord & string, label: string, rows: number, hint?: string) => (
    <Field label={label} htmlFor={`f-${name}`} error={err(name)} hint={hint}>
      <textarea id={`f-${name}`} name={name} rows={rows} defaultValue={String(record[name])} disabled={!can(name)} className="field-input" />
    </Field>
  );
  const sub = (field: string, name: string, label: string, value: string | number, extra: { hint?: string; area?: number } = {}) => (
    <Field label={label} htmlFor={`f-${name}`} error={err(name)} hint={extra.hint}>
      {extra.area ? (
        <textarea id={`f-${name}`} name={name} rows={extra.area} defaultValue={value} disabled={!can(field)} className="field-input" />
      ) : (
        <input id={`f-${name}`} name={name} defaultValue={value} disabled={!can(field)} className="field-input" />
      )}
    </Field>
  );
  const photoErr = err("image") ?? err("image.alt");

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
      className="grid gap-6"
    >
      <nav aria-label="Sections" className="no-scrollbar -mt-2 flex gap-1 overflow-x-auto">
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="whitespace-nowrap rounded-full border border-mist bg-white px-3 py-1 font-bold text-ink-700 hover:text-ink-950">{label}</a>
        ))}
      </nav>

      {state?.message && !state.ok && state.errors && (
        <div role="alert" className="adm-card p-4 text-error">
          <p className="m-0 font-bold">{state.message}</p>
          <ul className="m-0 mt-2 list-disc pl-5 text-[13px]">
            {Object.entries(state.errors).map(([key, message]) => (
              <li key={key}>{key}: {message}</li>
            ))}
          </ul>
        </div>
      )}

      <Section id="basics" title="Basics" hint="Names and short facts shown on cards and at the top of the page.">
        <div className="grid gap-5 sm:grid-cols-2">
          {text("title", "Title")}
          {text("tripType", "Trip type", "The small label above the title, like Private Yachts.")}
          {text("shortName", "Short name")}
          {text("duration", "Duration", "For example 3 hours.")}
          {text("location", "Location")}
          {text("time", "Time shown on the card")}
          {text("meta", "Card line", "One short line under the card title.")}
          {text("highlight", "Highlight", "The one thing that sells it.")}
        </div>
      </Section>

      <Section id="story" title="Story" hint="What guests read to decide.">
        {area("description", "Short description", 3, "Shown on cards and in search results.")}
        {area("overview", "Overview", 6, "The main paragraph on the experience page.")}
        <Sub title="Highlights">
          <ListEditor name="highlights" items={record.highlights} disabled={!can("highlights")} placeholder="A highlight" add="Add highlight" />
          <Err>{err("highlights")}</Err>
        </Sub>
      </Section>

      <Section id="included" title="Included" hint="What the price covers, and what it does not. Press Enter to add the next line.">
        <div className="grid gap-6 lg:grid-cols-2">
          <Sub title="Included">
            <ListEditor name="inclusions" items={record.inclusions} disabled={!can("inclusions")} placeholder="Something included" add="Add item" mark="check" />
            <Err>{err("inclusions")}</Err>
          </Sub>
          <Sub title="Not included">
            <ListEditor name="exclusions" items={record.exclusions} disabled={!can("exclusions")} placeholder="Something not included" add="Add item" mark="cross" />
            <Err>{err("exclusions")}</Err>
          </Sub>
        </div>
        <Sub title="Policies">
          <ListEditor name="policies" items={record.policies} disabled={!can("policies")} placeholder="A policy" add="Add policy" />
          <Err>{err("policies")}</Err>
        </Sub>
      </Section>

      <Section id="schedule" title="Schedule" hint="How the trip unfolds, in order. The first box can be a time or something like −20 min.">
        <ScheduleEditor name="schedule" items={record.schedule} disabled={!can("schedule")} />
        <Err>{err("schedule")}</Err>
      </Section>

      <Section id="meeting" title="Meeting point" hint="Where guests find you.">
        <div className="grid gap-5 sm:grid-cols-2">
          {sub("meetingPoint", "meetingPoint.name", "Place name", record.meetingPoint.name)}
          {sub("meetingPoint", "meetingPoint.address", "Address", record.meetingPoint.address)}
        </div>
        {sub("meetingPoint", "meetingPoint.instructions", "How to find it", record.meetingPoint.instructions, { area: 3 })}
      </Section>

      <Section id="photos" title="Photos" hint="Pick from the site's photo library.">
        <Sub title="Main photo">
          <MainPhoto defaultKey={imageKey(record.image)} defaultAlt={record.image.alt} disabled={!can("image")} error={photoErr} />
        </Sub>
        <Sub title="Gallery">
          <GalleryPicker gallery={record.gallery} disabled={!can("gallery")} error={err("gallery")} />
        </Sub>
      </Section>

      <Section id="chapter" title="Home page story" hint="The full-screen chapter for this experience on the home page.">
        <div className="grid gap-5 sm:grid-cols-2">
          {sub("chapter", "chapter.headline1", "Headline, first line", record.chapter.headline[0])}
          {sub("chapter", "chapter.headline2", "Headline, second line", record.chapter.headline[1])}
        </div>
        {sub("chapter", "chapter.copy", "Paragraph", record.chapter.copy, { area: 3 })}
        {sub("chapter", "chapter.cta", "Button text", record.chapter.cta)}
      </Section>

      <Section id="availability" title="Availability" hint={`Owner only${can("enabled") ? "" : ", read-only for your role"}.`}>
        <Sub title="Visibility">
          <Switch name="enabled" defaultChecked={record.enabled} disabled={!can("enabled")} on="On: listed and bookable" off="Off: hidden from the site" />
          <Err>{err("enabled")}</Err>
        </Sub>
        <AvailabilityCalendar
          opens={record.bookingOpensOn ?? ""}
          closes={record.bookingClosesOn ?? ""}
          blocked={record.blockedDates}
          disabledWindow={!can("bookingOpensOn")}
          disabledBlocked={!can("blockedDates")}
          errors={{ opens: err("bookingOpensOn"), closes: err("bookingClosesOn"), blocked: err("blockedDates") }}
        />
      </Section>

      <Section id="pricing" title="Pricing" hint={`Owner only${can("price") ? "" : ", read-only for your role"}.`}>
        <Sub title="How it is priced">
          <Segmented
            name="price.unit"
            label="Pricing model"
            defaultValue={record.price.unit}
            disabled={!can("price")}
            onChange={setUnit}
            options={[{ value: "per_guest", label: "Per guest" }, { value: "per_charter", label: "Per charter" }, { value: "quote", label: "Quote on request" }]}
          />
          <Err>{err("price.unit")}</Err>
        </Sub>
        <Sub title={unit === "quote" ? "Price" : unit === "per_charter" ? "Price from, per charter" : "Price from, per guest"}>
          <Money name="price.from" defaultValue={record.price.from ?? ""} disabled={!can("price")} quote={unit === "quote"} />
          <Err>{err("price.from")}</Err>
        </Sub>
        <p className="m-0 text-[13px] text-ink-700">
          {unit === "quote" ? "Guests send a request and you reply with a price." : "Guests see the total and book straight away."}
        </p>
        {/* Booking mode follows the pricing model: quote exactly when the price is a quote. */}
        <input type="hidden" name="bookingMode" value={unit === "quote" ? "quote" : "instant"} disabled={!can("bookingMode")} />
        <Err>{err("bookingMode")}</Err>
      </Section>

      <Section id="options" title="Booking options" hint={`What guests choose when they book. Owner only${can("options") ? "" : ", read-only for your role"}.`}>
        <div className="grid gap-5 sm:grid-cols-2">
          {sub("options", "options.timeLabel", "Time question", options.timeLabel, { hint: "For example Departure slot." })}
          {sub("options", "options.guests.label", "Guests question", options.guests.label)}
        </div>
        <Sub title={options.timeLabel || "Times"}>
          <ChipInput name="options.times" items={options.times} disabled={!can("options")} placeholder="Type a time, press Enter" label="Add a time" />
          <Err>{err("options.times")}</Err>
        </Sub>
        <Sub title="Party size">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-ink-700">From</span>
            <Stepper name="options.guests.min" label="Minimum guests" defaultValue={options.guests.min} min={1} max={500} disabled={!can("options")} />
            <span className="text-ink-700">to</span>
            <Stepper name="options.guests.max" label="Maximum guests" defaultValue={options.guests.max} min={1} max={500} disabled={!can("options")} />
            <span className="text-ink-700">guests</span>
          </div>
          <Err>{err("options.guests.min") ?? err("options.guests.max")}</Err>
        </Sub>
        {sub("options", "options.guests.note", "Note under the guest count", options.guests.note ?? "")}
        <Sub title="Durations">
          <ChoiceCards group="options.durations" noun="Duration" rows={options.durations ?? []} disabled={!can("options")} error={err("options.durations")} />
        </Sub>
        <Sub title="Package">
          {sub("options", "options.package.label", "Package question", options.package?.label ?? "", { hint: "For example Pass tier. Clear it and remove every choice to drop the package." })}
          <ChoiceCards group="options.package.choices" noun="Choice" rows={options.package?.choices ?? []} disabled={!can("options")} error={err("options.package.choices")} />
        </Sub>
        <Sub title="Extras">
          <ChoiceCards group="options.extras" noun="Extra" rows={options.extras ?? []} disabled={!can("options")} error={err("options.extras")} />
        </Sub>
      </Section>

      <div className="sticky bottom-0 -mx-4 flex items-center gap-4 border-t border-mist bg-paper-blue/95 px-4 py-3 sm:-mx-8 sm:px-8">
        <button type="submit" disabled={pending} className="primary-button">
          {pending ? "Saving…" : "Save changes"}
        </button>
        {state?.message && <span role={state.ok ? "status" : "alert"} className={state.ok ? "text-ink-950" : "text-error"}>{state.message}</span>}
      </div>
    </form>
  );
}
