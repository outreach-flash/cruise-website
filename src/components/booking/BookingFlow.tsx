"use client";

import clsx from "clsx";
import Link from "next/link";
import { useEffect, useReducer, useRef, useTransition, type FormEvent } from "react";
import { submitBooking } from "@/app/experiences/[slug]/[product]/actions";
import { Field } from "@/components/forms/Field";
import type { ProductRecord } from "@/content/types";
import { bookableRange, dateAvailability } from "@/lib/booking/availability";
import { formatDate, formatFromPrice, formatMoney, pluralGuests } from "@/lib/booking/format";
import { useTodayISO } from "@/lib/booking/useTodayISO";
import { priceBooking, type BookingSelection } from "@/lib/booking/pricing";
import { showValue, validateCustomValues, type CustomValue, type FieldDef } from "@/lib/booking/custom-fields";
import { contactMethods, fieldErrors, foldUnrenderedErrors, guestContactSchema, reach, type ContactMethod } from "@/lib/booking/schema";

const STEPS = ["Details", "Your details", "Review"] as const;

const METHOD_LABEL: Record<ContactMethod, { label: string; field: string; type: string; placeholder: string; autoComplete: string }> = {
  email: { label: "Email", field: "Email address", type: "email", placeholder: "alex@example.com", autoComplete: "email" },
  phone: { label: "Phone", field: "Phone number", type: "tel", placeholder: "98765 43210", autoComplete: "tel-national" },
  whatsapp: { label: "WhatsApp", field: "WhatsApp number", type: "tel", placeholder: "98765 43210", autoComplete: "tel-national" },
};

/** "email", "phone", "WhatsApp" — brand names keep their capitals mid-sentence. */
function channelName(method: ContactMethod): string {
  return method === "whatsapp" ? "WhatsApp" : METHOD_LABEL[method].label.toLowerCase();
}

interface Contact {
  name: string;
  method: ContactMethod;
  value: string;
  /** Country dial code for phone and WhatsApp; India by default, guests can change it. */
  dial: string;
  notes: string;
}

interface State {
  step: number;
  selection: BookingSelection;
  contact: Contact;
  custom: Record<string, CustomValue>;
  errors: Record<string, string>;
  reference: string | null;
}

type Action =
  | { type: "selection"; patch: Partial<BookingSelection> }
  | { type: "toggleExtra"; id: string }
  | { type: "contact"; patch: Partial<Contact> }
  | { type: "custom"; key: string; value: CustomValue }
  | { type: "step"; step: number }
  | { type: "errors"; errors: Record<string, string> }
  | { type: "submitted"; reference: string }
  | { type: "edit" };

/** Keep compatible choices when the experience changes; clear only what no longer applies. */
function reconcile(selection: BookingSelection, experience: ProductRecord): BookingSelection {
  const { options } = experience;
  return {
    date: selection.date,
    time: options.times.includes(selection.time) ? selection.time : options.times.length === 1 ? options.times[0] : "",
    durationId: options.durations?.some((d) => d.id === selection.durationId) ? selection.durationId : "",
    packageId: options.package?.choices.some((c) => c.id === selection.packageId)
      ? selection.packageId
      : (options.package?.choices[0]?.id ?? ""),
    extras: selection.extras.filter((id) => options.extras?.some((e) => e.id === id)),
    guests: Math.min(options.guests.max, Math.max(options.guests.min, selection.guests)),
  };
}

function withoutKeys(errors: Record<string, string>, keys: string[]) {
  if (!keys.some((key) => errors[key])) return errors;
  const next = { ...errors };
  for (const key of keys) delete next[key];
  return next;
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "selection":
      return { ...state, selection: { ...state.selection, ...action.patch }, errors: withoutKeys(state.errors, Object.keys(action.patch)) };
    case "toggleExtra": {
      const extras = state.selection.extras.includes(action.id)
        ? state.selection.extras.filter((id) => id !== action.id)
        : [...state.selection.extras, action.id];
      return { ...state, selection: { ...state.selection, extras } };
    }
    case "contact":
      return { ...state, contact: { ...state.contact, ...action.patch }, errors: withoutKeys(state.errors, Object.keys(action.patch)) };
    case "custom":
      return { ...state, custom: { ...state.custom, [action.key]: action.value }, errors: withoutKeys(state.errors, [`custom.${action.key}`]) };
    case "step":
      return { ...state, step: action.step, errors: {} };
    case "errors":
      return { ...state, errors: action.errors };
    case "submitted":
      return { ...state, reference: action.reference };
    case "edit":
      return { ...state, reference: null, step: 0 };
  }
}

function init(experience: ProductRecord): State {
  const base: BookingSelection = { date: "", time: "", durationId: "", packageId: "", extras: [], guests: 2 };
  return {
    step: 0,
    selection: reconcile(base, experience),
    contact: { name: "", method: "email", value: "", dial: "+91", notes: "" },
    custom: {},
    errors: {},
    reference: null,
  };
}

function validateDetails(experience: ProductRecord, selection: BookingSelection, minDate: string) {
  const errors: Record<string, string> = {};
  const { options } = experience;
  if (!selection.date) errors.date = "Please choose a date.";
  else if (minDate && dateAvailability(experience, selection.date, minDate) !== "ok")
    errors.date = "That date isn't available. Please choose another.";
  if (!selection.time) errors.time = `Please choose a ${options.timeLabel.toLowerCase()}.`;
  if (options.durations && !selection.durationId) errors.durationId = "Please choose a charter duration.";
  if (options.package && !selection.packageId) errors.packageId = `Please choose a ${options.package.label.toLowerCase()}.`;
  return errors;
}

const RENDERED_ERROR_KEYS = ["date", "time", "durationId", "packageId", "name", "value"];

/** The guest-facing part of a client-defined field; the server re-checks every answer against its own copy. */
export type GuestField = Pick<FieldDef, "key" | "label" | "type" | "options" | "required">;

export function BookingFlow({ experienceSlug, product: experience, customFields = [] }: { experienceSlug: string; product: ProductRecord; customFields?: GuestField[] }) {
  const [state, dispatch] = useReducer(reducer, experience, init);
  const minDate = useTodayISO();
  const formRef = useRef<HTMLFormElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
  }, [state.step]);

  // After submit focus the confirmation; after "Edit request" unmounts it, return focus to the form.
  const submitted = useRef(false);
  useEffect(() => {
    if (state.reference) confirmRef.current?.focus();
    else if (submitted.current) formRef.current?.querySelector<HTMLElement>("input, button")?.focus();
    submitted.current = Boolean(state.reference);
  }, [state.reference]);

  const focusFirstError = (errors: Record<string, string>) => {
    const first = Object.keys(errors)[0];
    if (!first) return;
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus());
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (state.step === 0) {
      const errors = validateDetails(experience, state.selection, minDate);
      if (Object.keys(errors).length) {
        dispatch({ type: "errors", errors });
        focusFirstError(errors);
        return;
      }
      dispatch({ type: "step", step: 1 });
      return;
    }
    if (state.step === 1) {
      const parsed = guestContactSchema.safeParse({ ...state.contact, value: reach(state.contact) });
      const custom = validateCustomValues(asDefs(customFields), state.custom);
      if (!parsed.success || Object.keys(custom.errors).length) {
        const errors = { ...(parsed.success ? {} : fieldErrors(parsed.error)), ...prefixed(custom.errors) };
        dispatch({ type: "errors", errors });
        focusFirstError(errors);
        return;
      }
      dispatch({ type: "step", step: 2 });
      return;
    }
    // Review → submit. Re-validate everything (slot or rate could have changed in Phase 1).
    const detailErrors = validateDetails(experience, state.selection, minDate);
    if (Object.keys(detailErrors).length) {
      dispatch({ type: "step", step: 0 });
      dispatch({ type: "errors", errors: detailErrors });
      focusFirstError(detailErrors);
      return;
    }
    const website = new FormData(event.currentTarget as HTMLFormElement).get("website");
    startTransition(async () => {
      const result = await submitBooking(experienceSlug, experience.slug, {
        ...state.selection,
        contact: { name: state.contact.name, method: state.contact.method, value: reach(state.contact), notes: state.contact.notes || undefined },
        custom: validateCustomValues(asDefs(customFields), state.custom).values,
        ...(typeof website === "string" && website ? { website } : {}),
      });
      if (result.ok) return dispatch({ type: "submitted", reference: result.reference });
      const errors = foldUnrenderedErrors(result.errors, [...RENDERED_ERROR_KEYS, ...customFields.map((f) => `custom.${f.key}`)]);
      const key = Object.keys(errors).find((k) => k !== "form");
      if (key) dispatch({ type: "step", step: ["name", "value", "notes", "method"].includes(key) || key.startsWith("custom.") ? 1 : 0 });
      dispatch({ type: "errors", errors });
      if (key) focusFirstError(errors);
      else requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[role="alert"]')?.focus());
    });
  };

  const summary = priceBooking(experience, state.selection);
  const totalText = summary.kind === "quote" ? "On request" : formatMoney(summary.total, summary.currency);
  const isQuote = experience.bookingMode === "quote";
  const price = formatFromPrice(experience);

  return (
    <div
      id="book"
      role="region"
      aria-labelledby="book-title"
      className="flex scroll-mt-[calc(var(--header-h)+16px)] flex-col border border-mist bg-white p-[clamp(16px,2.4dvh,24px)] lg:max-h-[calc(100dvh-var(--header-h)-32px)]"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-mist pb-3">
        <h2 id="book-title" className="m-0 font-display text-[24px] font-normal leading-tight">
          {isQuote ? "Request a quote" : "Book this experience"}
        </h2>
        <p className="m-0 whitespace-nowrap font-display text-[20px] leading-tight">
          <span className="micro mr-1.5 text-ink-700">{price.label}</span>
          {price.value} {price.suffix && <small className="font-body text-[12px]">{price.suffix}</small>}
        </p>
      </div>

      {state.reference ? (
        <Confirmation
          ref={confirmRef}
          reference={state.reference}
          experience={experience}
          selection={state.selection}
          contact={state.contact}
          onEdit={() => dispatch({ type: "edit" })}
        />
      ) : (
        <>
          <ol className="mb-3 grid list-none grid-cols-3 gap-2 p-0" aria-label="Booking steps">
            {STEPS.map((label, index) => (
              <li key={label} aria-current={state.step === index ? "step" : undefined}>
                <span className={clsx("block h-px", index <= state.step ? "bg-ink-950" : "bg-mist")} />
                <span className={clsx("micro mt-2 block truncate", index === state.step ? "text-ink-950" : "text-ink-700")}>
                  {index + 1} · {label}
                </span>
              </li>
            ))}
          </ol>

          <form ref={formRef} noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col" aria-label={`Step ${state.step + 1}: ${STEPS[state.step]}`}>
            <div ref={contentRef} data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 pr-1">
              {state.step === 0 && (
                <>
                  <StepDetails experience={experience} state={state} dispatch={dispatch} minDate={minDate} />
                  <div className="mt-5 bg-paper-blue p-4">
                    <SummaryList experience={experience} selection={state.selection} compact />
                  </div>
                </>
              )}
              {state.step === 1 && <StepContact state={state} dispatch={dispatch} fields={customFields} />}
              {state.step === 2 && <StepReview experience={experience} state={state} customFields={customFields} />}
            </div>

            {state.step === 2 && (
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
            )}
            {state.errors.form && (
              <p role="alert" tabIndex={-1} className="m-0 border-t border-mist pt-3 text-[13px] text-error">
                {state.errors.form}
              </p>
            )}
            <div className="flex items-center gap-3 border-t border-mist pt-3">
              {state.step > 0 && (
                <button type="button" className="ghost-button" onClick={() => dispatch({ type: "step", step: state.step - 1 })}>
                  <span aria-hidden="true">←</span> Back
                </button>
              )}
              <p className="m-0 ml-auto text-right text-[13px] leading-tight" aria-live="polite">
                <span className="micro block text-ink-700">{isQuote ? "Price" : "Total"}</span>
                {totalText}
              </p>
              <button type="submit" className="primary-button flex-none" disabled={pending} aria-busy={pending}>
                {state.step < 2 ? "Continue" : isQuote ? "Send quote request" : "Send booking request"} <span aria-hidden="true">→</span>
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}

/* ───────────────────────────── Steps ───────────────────────────── */

interface StepProps {
  state: State;
  dispatch: (action: Action) => void;
}

function StepDetails({ experience, state, dispatch, minDate }: StepProps & { experience: ProductRecord; minDate: string }) {
  const { options } = experience;
  const { selection, errors } = state;
  const set = (patch: Partial<BookingSelection>) => dispatch({ type: "selection", patch });

  return (
    <div className="grid gap-[clamp(14px,2.8dvh,28px)]">

      <div className="grid gap-5">
        <Field label="Date" htmlFor="book-date" error={errors.date}>
          <input
            id="book-date"
            name="date"
            type="date"
            min={minDate ? bookableRange(experience, minDate).min : undefined}
            max={minDate ? (bookableRange(experience, minDate).max ?? undefined) : undefined}
            value={selection.date}
            onChange={(e) => set({ date: e.target.value })}
            className="field-input"
          />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="field-label" id="guests-label">
            {options.guests.label}
          </span>
          <div className="flex items-center gap-3" role="group" aria-labelledby="guests-label">
            <button
              type="button"
              className="grid size-11 place-items-center border border-ink-950/30 disabled:opacity-30"
              onClick={() => set({ guests: selection.guests - 1 })}
              disabled={selection.guests <= options.guests.min}
              aria-label="Fewer guests"
            >
              −
            </button>
            <output aria-live="polite" className="min-w-[96px] text-center font-display text-[24px]">
              {pluralGuests(selection.guests)}
            </output>
            <button
              type="button"
              className="grid size-11 place-items-center border border-ink-950/30 disabled:opacity-30"
              onClick={() => set({ guests: selection.guests + 1 })}
              disabled={selection.guests >= options.guests.max}
              aria-label="More guests"
            >
              +
            </button>
          </div>
          {options.guests.note && <p className="m-0 text-[11px] text-ink-700">{options.guests.note}</p>}
        </div>
      </div>

      <ChipGroup
        legend={options.timeLabel}
        name="time"
        value={selection.time}
        error={errors.time}
        options={options.times.map((time) => ({ value: time, label: time }))}
        onChange={(time) => set({ time })}
      />

      {options.durations && (
        <ChipGroup
          legend="Charter duration"
          name="durationId"
          value={selection.durationId}
          error={errors.durationId}
          options={options.durations.map((d) => ({ value: d.id, label: d.label }))}
          onChange={(durationId) => set({ durationId })}
        />
      )}

      {options.package && (
        <fieldset className="m-0 border-0 p-0">
          <legend className="field-label mb-2">{options.package.label}</legend>
          <div className="grid gap-2">
            {options.package.choices.map((choice) => (
              <label
                key={choice.id}
                className="flex cursor-pointer items-start justify-between gap-3 border border-mist p-3 has-[:checked]:border-ink-950 has-[:checked]:bg-paper-blue has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-copper"
              >
                <input
                  type="radio"
                  name="packageId"
                  value={choice.id}
                  checked={selection.packageId === choice.id}
                  onChange={() => set({ packageId: choice.id })}
                  className="sr-only"
                />
                <span>
                  <span className="block text-[14px]">{choice.label}</span>
                  {choice.description && <span className="block text-[11px] text-ink-700">{choice.description}</span>}
                </span>
                <span className="whitespace-nowrap text-[12px] text-ink-700">
                  {choice.price ? `+${formatMoney(choice.price)} / ${choice.unit === "per_booking" ? "booking" : "guest"}` : "Included"}
                </span>
              </label>
            ))}
          </div>
          {errors.packageId && <p className="mt-2 text-[12px] text-error">{errors.packageId}</p>}
        </fieldset>
      )}

      {options.extras && options.extras.length > 0 && (
        <fieldset className="m-0 border-0 p-0">
          <legend className="field-label mb-2">
            Extras <span className="ml-1.5 text-[9px] normal-case tracking-normal text-ink-700">Optional</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {options.extras.map((extra) => (
              <label
                key={extra.id}
                className="inline-flex min-h-10 cursor-pointer items-center gap-2 border border-ink-950/25 px-3 text-[12px] has-[:checked]:border-ink-950 has-[:checked]:bg-ink-950 has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-copper"
              >
                <input
                  type="checkbox"
                  name="extras"
                  value={extra.id}
                  checked={selection.extras.includes(extra.id)}
                  onChange={() => dispatch({ type: "toggleExtra", id: extra.id })}
                  className="sr-only"
                />
                {extra.label}
                <span className="opacity-70">
                  {extra.price ? `+${formatMoney(extra.price)}${extra.unit === "per_guest" ? " pp" : ""}` : "on quote"}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

function StepContact({ state, dispatch, fields }: StepProps & { fields: GuestField[] }) {
  const { contact, errors } = state;
  const method = METHOD_LABEL[contact.method];
  const set = (patch: Partial<Contact>) => dispatch({ type: "contact", patch });

  return (
    <div className="grid gap-[clamp(14px,2.8dvh,28px)]">
      <p className="m-0 text-[13px] text-ink-700">How should we reach you? We use this only for this booking.</p>
      <Field label="Your name" htmlFor="book-name" error={errors.name}>
        <input
          id="book-name"
          name="name"
          autoComplete="name"
          placeholder="Alex Morgan"
          value={contact.name}
          onChange={(e) => set({ name: e.target.value })}
          className="field-input"
        />
      </Field>
      <ChipGroup
        legend="Preferred contact method"
        name="method"
        value={contact.method}
        options={contactMethods.map((m) => ({ value: m, label: METHOD_LABEL[m].label }))}
        onChange={(value) => set({ method: value as ContactMethod })}
      />
      <Field label={method.field} htmlFor="book-contact" error={errors.value}>
        <div className="flex gap-2">
          {contact.method !== "email" && (
            <input
              name="dial"
              type="tel"
              aria-label="Country code"
              autoComplete="tel-country-code"
              maxLength={5}
              value={contact.dial}
              onChange={(e) => set({ dial: e.target.value })}
              className="field-input w-[76px] shrink-0"
            />
          )}
          <input
            id="book-contact"
            name="value"
            type={method.type}
            autoComplete={method.autoComplete}
            placeholder={method.placeholder}
            value={contact.value}
            onChange={(e) => set({ value: e.target.value })}
            className="field-input min-w-0 flex-1"
          />
        </div>
      </Field>
      <Field label="Anything we should know?" htmlFor="book-notes" optional>
        <textarea
          id="book-notes"
          name="notes"
          rows={2}
          placeholder="A birthday, dietary needs, mobility access…"
          value={contact.notes}
          onChange={(e) => set({ notes: e.target.value })}
          className="field-input resize-y"
        />
      </Field>
      {fields.map((f) => (
        <CustomField key={f.key} field={f} value={state.custom[f.key]} error={errors[`custom.${f.key}`]} onChange={(value) => dispatch({ type: "custom", key: f.key, value })} />
      ))}
    </div>
  );
}

function StepReview({ experience, state, customFields }: { experience: ProductRecord; state: State; customFields: GuestField[] }) {
  const isQuote = experience.bookingMode === "quote";
  return (
    <div className="grid gap-[clamp(14px,2.8dvh,28px)]">
      <StepTitle
        title="Review your"
        emphasis="request."
        note={
          isQuote
            ? "The operator prices your charter and replies with a quote and a secure payment link."
            : "In the live product you pay securely on the next step and your booking is confirmed instantly."
        }
      />
      <div className="grid gap-6">
        <dl className="m-0 text-[13px]">
          {reviewRows(experience, state, customFields).map(([term, detail]) => (
            <div key={term} className="flex justify-between gap-5 border-b border-mist py-2">
              <dt className="text-ink-700">{term}</dt>
              <dd className="m-0 text-right">{detail}</dd>
            </div>
          ))}
        </dl>
        <div className="bg-paper-blue p-5">
          <SummaryList experience={experience} selection={state.selection} />
        </div>
      </div>
      <p className="micro m-0 text-ink-700">Concept demonstration · No request is transmitted or stored.</p>
    </div>
  );
}

function reviewRows(experience: ProductRecord, state: State, customFields: GuestField[]): [string, string][] {
  const { options } = experience;
  const { selection, contact } = state;
  const rows: [string, string][] = [
    ["Experience", experience.title],
    ["Date", formatDate(selection.date)],
    [options.timeLabel, selection.time],
  ];
  const duration = options.durations?.find((d) => d.id === selection.durationId);
  if (duration) rows.push(["Duration", duration.label]);
  const pkg = options.package?.choices.find((c) => c.id === selection.packageId);
  if (pkg) rows.push([options.package!.label, pkg.label]);
  rows.push([options.guests.label, pluralGuests(selection.guests)]);
  const extras = selection.extras.map((id) => options.extras?.find((e) => e.id === id)?.label).filter(Boolean);
  if (extras.length) rows.push(["Extras", extras.join(", ")]);
  rows.push(["Name", contact.name], [METHOD_LABEL[contact.method].label, reach(contact)]);
  const answers = validateCustomValues(asDefs(customFields), state.custom).values;
  for (const f of customFields) if (f.key in answers) rows.push([f.label, showValue(answers[f.key], f.type)]);
  return rows;
}

/* ───────────────────────────── Pieces ───────────────────────────── */

const asDefs = (fields: GuestField[]): FieldDef[] => fields.map((f) => ({ ...f, filledBy: "customer", enabled: true, experiences: [] }));
const prefixed = (errors: Record<string, string>) => Object.fromEntries(Object.entries(errors).map(([k, v]) => [`custom.${k}`, v]));

/** One client-defined question, rendered by its answer type. */
function CustomField({ field, value, error, onChange }: { field: GuestField; value: CustomValue | undefined; error?: string; onChange: (v: CustomValue) => void }) {
  const id = `book-custom-${field.key}`;
  const name = `custom.${field.key}`;
  const optional = !field.required;
  if (field.type === "yesno") {
    return (
      <Field label={field.label} htmlFor={id} error={error} optional={optional}>
        <label className="flex items-center gap-2 text-[14px]">
          <input id={id} name={name} type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} /> Yes
        </label>
      </Field>
    );
  }
  return (
    <Field label={field.label} htmlFor={id} error={error} optional={optional}>
      {field.type === "longtext" ? (
        <textarea id={id} name={name} rows={2} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} className="field-input resize-y" />
      ) : field.type === "choice" ? (
        <select id={id} name={name} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} className="field-input">
          <option value="">Choose…</option>
          {field.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ) : (
        <input id={id} name={name} type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"} step={field.type === "number" ? "any" : undefined} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} className="field-input" />
      )}
    </Field>
  );
}


function StepTitle({ title, emphasis, note }: { title: string; emphasis: string; note?: string }) {
  return (
    <div>
      <h3 className="display-heading mb-1 text-[clamp(26px,3.6dvh,34px)]">
        {title} <em>{emphasis}</em>
      </h3>
      {note && <p className="m-0 max-w-[52ch] text-[14px] text-ink-700">{note}</p>}
    </div>
  );
}

function ChipGroup({
  legend,
  name,
  value,
  options,
  onChange,
  error,
}: {
  legend: string;
  name: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <fieldset className="m-0 border-0 p-0" aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="field-label mb-2">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="inline-flex min-h-10 cursor-pointer items-center border border-ink-950/25 px-4 text-[12px] transition-colors hover:border-ink-950 has-[:checked]:border-ink-950 has-[:checked]:bg-ink-950 has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-copper"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
      {error && (
        <p id={`${name}-error`} className="mb-0 mt-2 text-[12px] text-error">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function SummaryList({ experience, selection, compact }: { experience: ProductRecord; selection: BookingSelection; compact?: boolean }) {
  const summary = priceBooking(experience, selection);
  return (
    <div aria-live="polite">
      <p className="eyebrow mb-2 text-ink-700">Your selection</p>
      {!compact && (
        <p className="mb-2 text-[12px] text-ink-700">
          {[formatDate(selection.date), selection.time].filter(Boolean).join(" · ") || "Date and time to be chosen"}
        </p>
      )}
      {compact && (
        <p className="mb-2 text-[12px] text-ink-700">
          {[formatDate(selection.date), selection.time, pluralGuests(selection.guests)].filter(Boolean).join(" · ")}
        </p>
      )}
      <ul className="m-0 list-none p-0 text-[12px]">
        {summary.lines.map((line) => (
          <li key={line.label} className="flex justify-between gap-4 border-b border-mist py-1.5">
            <span>
              {line.label}
              {line.detail && <span className="block text-[10px] text-ink-700">{line.detail}</span>}
            </span>
            <span className="whitespace-nowrap">{line.amount === null ? "—" : formatMoney(line.amount)}</span>
          </li>
        ))}
      </ul>
      <p className="mb-0 mt-3 flex items-baseline justify-between font-display text-[24px] leading-none">
        <span className="font-body text-[10px] uppercase tracking-[0.13em] text-ink-700">{summary.kind === "quote" ? "Price" : "Total"}</span>
        {summary.kind === "quote" ? "Quote requested" : formatMoney(summary.total, summary.currency)}
      </p>
    </div>
  );
}

function Confirmation({
  ref,
  reference,
  experience,
  selection,
  contact,
  onEdit,
}: {
  ref: React.Ref<HTMLDivElement>;
  reference: string;
  experience: ProductRecord;
  selection: BookingSelection;
  contact: Contact;
  onEdit: () => void;
}) {
  const isQuote = experience.bookingMode === "quote";
  return (
    <div ref={ref} tabIndex={-1} role="status" className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto outline-none" data-lenis-prevent>
      <span aria-hidden="true" className="mb-5 grid size-[52px] place-items-center rounded-full border border-copper text-[24px] text-copper">
        ✓
      </span>
      <p className="eyebrow mb-2 text-ink-700">Request received</p>
      <h3 className="display-heading mb-4 text-[clamp(30px,4.4dvh,40px)]">
        Your reference
        <br />
        <em>{reference}</em>
      </h3>
      <p className="mb-4 inline-flex items-center gap-2 self-start bg-paper-blue px-3 py-2 text-[12px]">
        <span className="size-2 rounded-full bg-copper" aria-hidden="true" />
        {isQuote ? "Awaiting operator quote" : "Awaiting operator confirmation"}
      </p>
      <p className="mb-2 max-w-[56ch] text-[14px] text-ink-700">
        {experience.title} · {formatDate(selection.date)} · {selection.time} · {pluralGuests(selection.guests)}.{" "}
        {isQuote
          ? `The operator will reply by ${channelName(contact.method)} at ${reach(contact)} with your quote.`
          : `We'll confirm by ${channelName(contact.method)} at ${reach(contact)}.`}
      </p>
      <p className="micro mb-6 text-ink-700">Concept demonstration — no request was transmitted or stored.</p>
      <div className="no-print flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="button" className="primary-button" onClick={() => window.print()}>
          Print receipt <span aria-hidden="true">↗</span>
        </button>
        <button type="button" className="ghost-button" onClick={onEdit}>
          Edit request
        </button>
        <Link href="/#experiences" className="ghost-button">
          Browse more experiences
        </Link>
      </div>
    </div>
  );
}
