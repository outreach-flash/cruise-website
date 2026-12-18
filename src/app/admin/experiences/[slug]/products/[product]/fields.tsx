"use client";

import { createContext, useContext, type ReactNode } from "react";
import { ExperienceCard } from "@/components/experience/ExperienceCard";
import { images } from "@/content/images";
import type { ProductRecord, ImageAsset } from "@/content/types";
import { formatFromPrice } from "@/lib/booking/format";
import { Input } from "@/components/base/input/input";
import { Textarea } from "@/components/base/textarea/textarea";
import { AvailabilityCalendar, ChipInput, ChoiceCards, Err, GalleryPicker, ListEditor, MainPhoto, Money, PriceRuleRows, ScheduleEditor, Segmented, Stepper } from "./controls";

/**
 * The product's field groups, shared by the edit page and the Add product dialog so each field is defined once.
 * Each group renders bare fields; the caller wraps them in its own section. Inputs keep the names
 * `parseProductForm` reads, so both forms submit the same FormData.
 */

export const imageKey = (img: ImageAsset) => Object.entries(images).find(([, lib]) => lib.src === img.src)?.[0] ?? "";

type Fields = {
  record: ProductRecord;
  /** May the user change this top-level field? Fields they may not are disabled, so the browser never submits them. */
  can: (field: string) => boolean;
  /** The error to show under a field, by dotted key. */
  err: (name: string) => string | undefined;
  unit: string;
  setUnit: (unit: string) => void;
  /** Mark optional fields with the word "optional" (the dialog does; the edit page has no required marks). */
  markOptional?: boolean;
};

const FieldsCtx = createContext<Fields | null>(null);
export const FieldsProvider = FieldsCtx;
const useFields = () => useContext(FieldsCtx)!;

/** "Label (optional)" in the dialog, plain "Label" on the edit page. */
const useOpt = () => {
  const { markOptional } = useFields();
  return (label: string) => (markOptional ? `${label} (optional)` : label);
};

/** A titled group of controls. `field` names the value it edits, so the dialog can tell which field was left. */
export const Sub = ({ title, field, children }: { title: string; field?: string; children: ReactNode }) => (
  <div className="grid content-start gap-2" data-field={field}>
    <h3 className="m-0 text-body-medium text-text-primary">{title}</h3>
    {children}
  </div>
);

// BoardUI fields render a plain named <input>/<textarea>, so the dirty tracker and FormData see them unchanged.
function Field({ name, label, value, can, hint, rows }: { name: string; label: string; value: string | number; can: string; hint?: string; rows?: number }) {
  const f = useFields();
  const e = f.err(name);
  const shared = { name, label, defaultValue: String(value), isDisabled: !f.can(can), isInvalid: !!e, hint: e ?? hint };
  return rows ? <Textarea {...shared} rows={rows} /> : <Input {...shared} />;
}
const Text = ({ name, label, hint, rows }: { name: keyof ProductRecord & string; label: string; hint?: string; rows?: number }) => {
  const { record } = useFields();
  return <Field name={name} label={label} value={String(record[name])} can={name} hint={hint} rows={rows} />;
};

export function OperatorFields() {
  const { record, can, err } = useFields();
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Text name="company" label="Company" />
      <Sub title="Run by" field="own">
        <Segmented name="own" label="Run by" defaultValue={String(record.own)} disabled={!can("own")} options={[{ value: "true", label: "Own" }, { value: "false", label: "Partner" }]} />
        <Err>{err("own")}</Err>
      </Sub>
    </div>
  );
}

export function PricingFields() {
  const { record, can, err, unit, setUnit } = useFields();
  return (
    <>
      <Sub title="How it is priced" field="price.unit">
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
      <Sub title={unit === "quote" ? "Price" : unit === "per_charter" ? "Price from, per charter" : "Price from, per guest"} field="price.from">
        <Money name="price.from" defaultValue={record.price.from ?? ""} disabled={!can("price")} quote={unit === "quote"} />
        <Err>{err("price.from")}</Err>
      </Sub>
      <p className="m-0 text-caption-1-medium text-text-secondary">
        {unit === "quote" ? "Guests send a request and you reply with a price." : "Guests see the total and book straight away."}
      </p>
      {/* Booking mode follows the pricing model: quote exactly when the price is a quote. */}
      <input type="hidden" name="bookingMode" value={unit === "quote" ? "quote" : "instant"} disabled={!can("bookingMode")} />
      <Err>{err("bookingMode")}</Err>
    </>
  );
}

export function SpecialPriceFields() {
  const { record, can, err, unit } = useFields();
  return (
    <PriceRuleRows rows={record.priceRules} disabled={!can("priceRules")} error={err("priceRules") ?? err("priceRules.from") ?? err("priceRules.to") ?? err("priceRules.value") ?? err("priceRules.label")} quote={unit === "quote"} />
  );
}

export function AvailabilityFields() {
  const { record, can, err } = useFields();
  return (
    <AvailabilityCalendar
      opens={record.bookingOpensOn ?? ""}
      closes={record.bookingClosesOn ?? ""}
      blocked={record.blockedDates}
      disabledWindow={!can("bookingOpensOn")}
      disabledBlocked={!can("blockedDates")}
      errors={{ opens: err("bookingOpensOn"), closes: err("bookingClosesOn"), blocked: err("blockedDates") }}
    />
  );
}

/** What every booking asks: the time and the party size. */
export function BookingCoreFields() {
  const { record, can, err } = useFields();
  const { options } = record;
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field name="options.timeLabel" label="Time question" value={options.timeLabel} can="options" hint="For example Departure slot." />
        <Field name="options.guests.label" label="Guests question" value={options.guests.label} can="options" />
      </div>
      <Sub title={options.timeLabel || "Times"} field="options.times">
        <ChipInput name="options.times" items={options.times} disabled={!can("options")} placeholder="Type a time, press Enter" label="Add a time" />
        <Err>{err("options.times")}</Err>
      </Sub>
      <Sub title="Party size" field="options.guests">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-body-regular text-text-secondary">From</span>
          <Stepper name="options.guests.min" label="Minimum guests" defaultValue={options.guests.min} min={1} max={500} disabled={!can("options")} />
          <span className="text-body-regular text-text-secondary">to</span>
          <Stepper name="options.guests.max" label="Maximum guests" defaultValue={options.guests.max} min={1} max={500} disabled={!can("options")} />
          <span className="text-body-regular text-text-secondary">guests</span>
        </div>
        <Err>{err("options.guests.min") ?? err("options.guests.max")}</Err>
      </Sub>
    </>
  );
}

/** The optional booking extras: a note, durations, a package and add-ons. */
export function BookingChoiceFields() {
  const { record, can, err } = useFields();
  const opt = useOpt();
  const { options } = record;
  return (
    <>
      <Field name="options.guests.note" label={opt("Note under the guest count")} value={options.guests.note ?? ""} can="options" />
      <Sub title={opt("Durations")} field="options.durations">
        <ChoiceCards group="options.durations" noun="Duration" rows={options.durations ?? []} disabled={!can("options")} error={err("options.durations")} />
      </Sub>
      <Sub title={opt("Package")} field="options.package">
        <Field name="options.package.label" label="Package question" value={options.package?.label ?? ""} can="options" hint="For example Pass tier. Clear it and remove every choice to drop the package." />
        <ChoiceCards group="options.package.choices" noun="Choice" rows={options.package?.choices ?? []} disabled={!can("options")} error={err("options.package.choices")} />
      </Sub>
      <Sub title={opt("Extras")} field="options.extras">
        <ChoiceCards group="options.extras" noun="Extra" rows={options.extras ?? []} disabled={!can("options")} error={err("options.extras")} />
      </Sub>
    </>
  );
}

export function BasicsFields() {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Text name="title" label="Title" />
      <Text name="tripType" label="Subtitle" hint="The small label above the title, like Private Yachts." />
      <Text name="duration" label="Duration" hint="For example 3 hours." />
      <Text name="location" label="Location" />
      <Text name="highlight" label="Highlight" hint="The one thing that sells it." />
    </div>
  );
}

export function StoryFields() {
  return (
    <>
      <Text name="description" label="Short description" rows={3} hint="Shown on cards and in search results." />
      <Text name="overview" label="Overview" rows={6} hint="The main paragraph on the experience page." />
    </>
  );
}

export function HighlightsField() {
  const { record, can, err } = useFields();
  const opt = useOpt();
  return (
    <Sub title={opt("Highlights")} field="highlights">
      <ListEditor name="highlights" items={record.highlights} disabled={!can("highlights")} placeholder="A highlight" add="Add highlight" />
      <Err>{err("highlights")}</Err>
    </Sub>
  );
}

export function IncludedFields() {
  const { record, can, err } = useFields();
  const opt = useOpt();
  return (
    <>
      <div className="grid gap-6 lg:grid-cols-2">
        <Sub title={opt("Included")} field="inclusions">
          <ListEditor name="inclusions" items={record.inclusions} disabled={!can("inclusions")} placeholder="Something included" add="Add item" mark="check" />
          <Err>{err("inclusions")}</Err>
        </Sub>
        <Sub title={opt("Not included")} field="exclusions">
          <ListEditor name="exclusions" items={record.exclusions} disabled={!can("exclusions")} placeholder="Something not included" add="Add item" mark="cross" />
          <Err>{err("exclusions")}</Err>
        </Sub>
      </div>
      <Sub title={opt("Policies")} field="policies">
        <ListEditor name="policies" items={record.policies} disabled={!can("policies")} placeholder="A policy" add="Add policy" />
        <Err>{err("policies")}</Err>
      </Sub>
    </>
  );
}

export function ScheduleField() {
  const { record, can, err } = useFields();
  return (
    <>
      <ScheduleEditor name="schedule" items={record.schedule} disabled={!can("schedule")} />
      <Err>{err("schedule")}</Err>
    </>
  );
}

export function MeetingFields() {
  const { record } = useFields();
  const { meetingPoint: m } = record;
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field name="meetingPoint.name" label="Place name" value={m.name} can="meetingPoint" />
        <Field name="meetingPoint.address" label="Address" value={m.address} can="meetingPoint" />
      </div>
      <Field name="meetingPoint.instructions" label="How to find it" value={m.instructions} can="meetingPoint" rows={3} />
    </>
  );
}

export function PhotoFields() {
  const { record, can, err } = useFields();
  return (
    <>
      <Sub title="Main photo" field="image">
        <MainPhoto defaultKey={imageKey(record.image)} defaultAlt={record.image.alt} disabled={!can("image")} error={err("image") ?? err("image.alt")} />
      </Sub>
      <Sub title="Gallery" field="gallery">
        <GalleryPicker gallery={record.gallery} disabled={!can("gallery")} error={err("gallery")} />
      </Sub>
    </>
  );
}

export type Draft = { title: string; tripType: string; location: string; duration: string; description: string; from: string; unit: string; imageKey: string; alt: string };
/** The preview's values from the form; a field the form does not render (finish mode hides sections) keeps `fallback`'s. */
export const readDraft = (form: HTMLFormElement, fallback: Draft): Draft => {
  const v = (n: string, k: keyof Draft) => (form.elements.namedItem(n) as HTMLInputElement | null)?.value ?? fallback[k];
  return {
    title: v("title", "title"), tripType: v("tripType", "tripType"), location: v("location", "location"), duration: v("duration", "duration"),
    description: v("description", "description"), from: v("price.from", "from"), unit: v("price.unit", "unit"), imageKey: v("image.key", "imageKey"), alt: v("image.alt", "alt"),
  };
};
export const sameDraft = (a: Draft, b: Draft) => (Object.keys(a) as (keyof Draft)[]).every((k) => a[k] === b[k]);
export const recordDraft = (record: ProductRecord): Draft => ({
  title: record.title, tripType: record.tripType, location: record.location, duration: record.duration, description: record.description,
  from: record.price.from === null ? "" : String(record.price.from), unit: record.price.unit, imageKey: imageKey(record.image), alt: record.image.alt,
});

/** The guest-facing card, drawn from what is in the form right now. Inert: it is a picture, not a link. */
export function GuestPreview({ draft, record }: { draft: Draft; record: ProductRecord }) {
  const lib = (images as Record<string, ImageAsset>)[draft.imageKey];
  const image = lib ? { ...lib, alt: draft.alt || lib.alt } : record.image;
  const from = draft.from === "" || Number.isNaN(Number(draft.from)) ? null : Number(draft.from);
  const unit = (draft.unit || record.price.unit) as ProductRecord["price"]["unit"];
  // A new product has no photo yet, and the card cannot draw without one.
  if (!image.src)
    return (
      <div className="grid aspect-[4/5] place-items-center rounded-3xl border border-dashed border-border-button-default p-6 text-center text-body-2-regular text-text-tertiary">
        Pick a main photo to see the guest card.
      </div>
    );
  return (
    <div inert aria-hidden="true" className="adm-preview">
      <ExperienceCard
        href="#"
        image={image}
        title={draft.title}
        subtitle={draft.tripType}
        meta={[draft.location, draft.duration].filter(Boolean).join(" · ")}
        description={draft.description}
        price={formatFromPrice({ price: { ...record.price, from, unit } })}
        cta={unit === "quote" ? "Request a quote" : "Book now"}
        sizes="280px"
      />
    </div>
  );
}
