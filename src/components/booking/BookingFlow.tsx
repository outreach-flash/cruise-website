"use client";

import clsx from "clsx";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useReducer, useRef, type FormEvent, type ReactNode } from "react";
import { Field } from "@/components/forms/Field";
import { Section } from "@/components/layout/Section";
import { categories } from "@/content/categories";
import { experiences, getExperience } from "@/content/experiences";
import { images } from "@/content/images";
import type { CategorySlug, Experience } from "@/content/types";
import { formatDate, formatFromPrice, formatMoney, pluralGuests } from "@/lib/booking/format";
import { useTodayISO } from "@/lib/booking/useTodayISO";
import { priceBooking, type BookingSelection } from "@/lib/booking/pricing";
import { createReference } from "@/lib/booking/reference";
import { contactMethods, fieldErrors, guestContactSchema, type ContactMethod } from "@/lib/booking/schema";

const STEPS = ["Experience", "Details", "Your details", "Review"] as const;

const METHOD_LABEL: Record<ContactMethod, { label: string; field: string; type: string; placeholder: string; autoComplete: string }> = {
  email: { label: "Email", field: "Email address", type: "email", placeholder: "alex@example.com", autoComplete: "email" },
  phone: { label: "Phone", field: "Phone number", type: "tel", placeholder: "+34 600 000 000", autoComplete: "tel" },
  whatsapp: { label: "WhatsApp", field: "WhatsApp number", type: "tel", placeholder: "+34 600 000 000", autoComplete: "tel" },
};

/** "email", "phone", "WhatsApp" — brand names keep their capitals mid-sentence. */
function channelName(method: ContactMethod): string {
  return method === "whatsapp" ? "WhatsApp" : METHOD_LABEL[method].label.toLowerCase();
}

interface Contact {
  name: string;
  method: ContactMethod;
  value: string;
  notes: string;
}

interface State {
  step: number;
  slug: string | null;
  browse: CategorySlug;
  selection: BookingSelection;
  contact: Contact;
  errors: Record<string, string>;
  reference: string | null;
}

type Action =
  | { type: "select"; slug: string; advance?: boolean }
  | { type: "browse"; category: CategorySlug }
  | { type: "selection"; patch: Partial<BookingSelection> }
  | { type: "toggleExtra"; id: string }
  | { type: "contact"; patch: Partial<Contact> }
  | { type: "step"; step: number }
  | { type: "errors"; errors: Record<string, string> }
  | { type: "submitted"; reference: string }
  | { type: "edit" };

/** Keep compatible choices when the experience changes; clear only what no longer applies. */
function reconcile(selection: BookingSelection, experience: Experience): BookingSelection {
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
    case "select": {
      const experience = getExperience(action.slug);
      if (!experience) return state;
      return {
        ...state,
        slug: experience.slug,
        browse: experience.category,
        selection: reconcile(state.selection, experience),
        errors: {},
        reference: null,
        step: action.advance ? Math.max(state.step, 1) : state.step,
      };
    }
    case "browse":
      return { ...state, browse: action.category };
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
    case "step":
      return { ...state, step: action.step, errors: {} };
    case "errors":
      return { ...state, errors: action.errors };
    case "submitted":
      return { ...state, reference: action.reference };
    case "edit":
      return { ...state, reference: null, step: 1 };
  }
}

function init(slug: string | null): State {
  const experience = getExperience(slug);
  const base: BookingSelection = { date: "", time: "", durationId: "", packageId: "", extras: [], guests: 2 };
  return {
    step: experience ? 1 : 0,
    slug: experience?.slug ?? null,
    browse: experience?.category ?? categories[0].slug,
    selection: experience ? reconcile(base, experience) : base,
    contact: { name: "", method: "email", value: "", notes: "" },
    errors: {},
    reference: null,
  };
}

function validateDetails(experience: Experience, selection: BookingSelection, minDate: string) {
  const errors: Record<string, string> = {};
  const { options } = experience;
  if (!selection.date) errors.date = "Please choose a date.";
  else if (minDate && selection.date < minDate) errors.date = "Please choose today or a future date.";
  if (!selection.time) errors.time = `Please choose a ${options.timeLabel.toLowerCase()}.`;
  if (options.durations && !selection.durationId) errors.durationId = "Please choose a charter duration.";
  if (options.package && !selection.packageId) errors.packageId = `Please choose a ${options.package.label.toLowerCase()}.`;
  return errors;
}

export function BookingFlow() {
  const searchParams = useSearchParams();
  const param = searchParams.get("experience");
  const [state, dispatch] = useReducer(reducer, param, init);
  const lastParam = useRef(param);
  const minDate = useTodayISO();
  const formRef = useRef<HTMLFormElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);

  const experience = getExperience(state.slug);

  // Arriving via a new ?experience= link while this page is preserved by <Activity>.
  useEffect(() => {
    if (param === lastParam.current) return;
    lastParam.current = param;
    if (param && getExperience(param)) dispatch({ type: "select", slug: param, advance: true });
  }, [param]);

  // Keep the URL shareable as the guest switches experiences.
  useEffect(() => {
    if (!state.slug || state.slug === lastParam.current) return;
    lastParam.current = state.slug;
    window.history.replaceState(null, "", `/book?experience=${state.slug}`);
  }, [state.slug]);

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
      if (!experience) {
        dispatch({ type: "errors", errors: { experience: "Please choose an experience to continue." } });
        return;
      }
      dispatch({ type: "step", step: 1 });
      return;
    }
    if (!experience) return;
    if (state.step === 1) {
      const errors = validateDetails(experience, state.selection, minDate);
      if (Object.keys(errors).length) {
        dispatch({ type: "errors", errors });
        focusFirstError(errors);
        return;
      }
      dispatch({ type: "step", step: 2 });
      return;
    }
    if (state.step === 2) {
      const parsed = guestContactSchema.safeParse(state.contact);
      if (!parsed.success) {
        const errors = fieldErrors(parsed.error);
        dispatch({ type: "errors", errors });
        focusFirstError(errors);
        return;
      }
      dispatch({ type: "step", step: 3 });
      return;
    }
    // Review → submit. Re-validate everything (slot or rate could have changed in Phase 1).
    const detailErrors = validateDetails(experience, state.selection, minDate);
    if (Object.keys(detailErrors).length) {
      dispatch({ type: "step", step: 1 });
      dispatch({ type: "errors", errors: detailErrors });
      focusFirstError(detailErrors);
      return;
    }
    dispatch({ type: "submitted", reference: createReference() });
  };

  const summary = experience ? priceBooking(experience, state.selection) : null;
  const totalText = !summary ? "" : summary.kind === "quote" ? "Quote requested" : formatMoney(summary.total, summary.currency);
  const isQuote = experience?.bookingMode === "quote";
  const heroImage = experience?.image ?? images.yacht;

  return (
    <Section aria-labelledby="book-title" className="flex bg-paper pt-[calc(var(--header-h)*0.82)]">
      <div className="grid min-h-0 w-full lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Left: what is being booked (always visible on desktop, PRD §4) */}
        <aside className="relative hidden min-h-0 flex-col bg-ink-950 text-white lg:flex" aria-label="Your booking">
          <div className="relative min-h-0 flex-1">
            <Image src={heroImage.src} alt={experience ? heroImage.alt : ""} fill sizes="40vw" className="object-cover" style={{ objectPosition: heroImage.position }} />
            <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(6,24,34,.85),transparent_60%)]" aria-hidden="true" />
            <div className="absolute inset-x-[clamp(20px,3vw,48px)] bottom-[clamp(16px,3dvh,32px)]">
              <p className="micro mb-2 text-white/75">{experience ? `${experience.location} · ${experience.duration}` : "The Waterline"}</p>
              <p className="display-heading m-0 text-[clamp(36px,min(4vw,7dvh),64px)]">{experience?.title ?? "Choose your experience"}</p>
            </div>
          </div>
          {experience && (
            <div className="m-[clamp(12px,2.5dvh,28px)] bg-paper-blue p-[clamp(14px,2.5dvh,24px)] text-ink-950">
              <SummaryList experience={experience} selection={state.selection} compact />
            </div>
          )}
        </aside>

        {/* Right: steps */}
        <div className="flex min-h-0 flex-col section-pad py-[clamp(12px,3dvh,40px)] lg:px-[clamp(32px,4.5vw,80px)]">
          {experience && (
            <div className="mb-3 flex items-center gap-3 border-b border-mist pb-3 lg:hidden">
              <div className="relative size-[52px] flex-none overflow-hidden bg-ink-900">
                <Image src={experience.image.src} alt="" fill sizes="52px" className="object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="m-0 truncate font-display text-[22px] leading-tight">{experience.title}</p>
                <p className="micro m-0 truncate text-ink-700">{experience.location}</p>
              </div>
              {!state.reference && state.step > 0 && (
                <button type="button" className="min-h-11 border-b border-current text-[11px]" onClick={() => dispatch({ type: "step", step: 0 })}>
                  Change
                </button>
              )}
            </div>
          )}

          <h1 id="book-title" className="sr-only">
            Book your experience
          </h1>

          {state.reference && experience ? (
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
              <ol className="mb-[clamp(12px,3dvh,32px)] grid list-none grid-cols-4 gap-2 p-0" aria-label="Booking steps">
                {STEPS.map((label, index) => (
                  <li key={label} aria-current={state.step === index ? "step" : undefined} className="group">
                    <span className={clsx("block h-px", index <= state.step ? "bg-ink-950" : "bg-mist")} />
                    <span className={clsx("micro mt-2 block truncate", index === state.step ? "text-ink-950" : "text-ink-700/70")}>
                      <span className="max-sm:hidden">{String(index + 1).padStart(2, "0")} · </span>
                      {label}
                    </span>
                  </li>
                ))}
              </ol>

              <form ref={formRef} noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col" aria-label={`Step ${state.step + 1}: ${STEPS[state.step]}`}>
                <div ref={contentRef} data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 pr-1">
                  {state.step === 0 && <StepExperience state={state} dispatch={dispatch} />}
                  {state.step === 1 && experience && <StepDetails experience={experience} state={state} dispatch={dispatch} minDate={minDate} />}
                  {state.step === 2 && <StepContact state={state} dispatch={dispatch} />}
                  {state.step === 3 && experience && <StepReview experience={experience} state={state} />}
                </div>

                <div className="flex items-center gap-4 border-t border-mist pt-[clamp(10px,2dvh,20px)]">
                  {state.step > 0 && (
                    <button type="button" className="ghost-button" onClick={() => dispatch({ type: "step", step: state.step - 1 })}>
                      <span aria-hidden="true">←</span> Back
                    </button>
                  )}
                  <p className="m-0 ml-auto text-right text-[12px] leading-tight lg:hidden" aria-live="polite">
                    {experience && (
                      <>
                        <span className="micro block text-ink-700">{isQuote ? "Price" : "Total"}</span>
                        {totalText}
                      </>
                    )}
                  </p>
                  <button type="submit" className="primary-button min-w-[220px] max-sm:min-w-0 lg:ml-auto">
                    {state.step < 3 ? "Continue" : isQuote ? "Submit quote request" : "Submit booking request"}{" "}
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </Section>
  );
}

/* ───────────────────────────── Steps ───────────────────────────── */

interface StepProps {
  state: State;
  dispatch: (action: Action) => void;
}

function StepExperience({ state, dispatch }: StepProps) {
  const list = experiences.filter((experience) => experience.category === state.browse);
  return (
    <div>
      <StepTitle title="Choose your" emphasis="experience." note="Pick a category, then the experience you'd like to book." />
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Category">
        {categories.map((category) => (
          <button
            key={category.slug}
            type="button"
            aria-pressed={state.browse === category.slug}
            onClick={() => dispatch({ type: "browse", category: category.slug })}
            className="inline-flex min-h-10 items-center border border-ink-950/25 px-4 text-[11px] tracking-[0.06em] transition-colors hover:border-ink-950 aria-pressed:border-ink-950 aria-pressed:bg-ink-950 aria-pressed:text-white"
          >
            {category.shortName}
          </button>
        ))}
      </div>
      <fieldset className="m-0 border-0 p-0">
        <legend className="field-label mb-3">Experience</legend>
        <div className="grid gap-3">
          {list.map((experience) => {
            const price = formatFromPrice(experience);
            return (
              <label
                key={experience.slug}
                className="flex cursor-pointer items-center gap-4 border border-mist p-3 transition-colors hover:border-ink-950/50 has-[:checked]:border-ink-950 has-[:checked]:bg-paper-blue has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-copper"
              >
                <input
                  type="radio"
                  name="experience"
                  value={experience.slug}
                  checked={state.slug === experience.slug}
                  onChange={() => dispatch({ type: "select", slug: experience.slug })}
                  className="sr-only"
                />
                <span className="relative h-[60px] w-[80px] flex-none overflow-hidden bg-ink-900">
                  <Image src={experience.image.src} alt="" fill sizes="80px" className="object-cover" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[22px] leading-tight">{experience.title}</span>
                  <span className="micro block truncate text-ink-700">
                    {experience.location} · {experience.duration}
                  </span>
                </span>
                <span className="whitespace-nowrap text-right text-[12px]">
                  <span className="micro block text-ink-700">{price.label}</span>
                  {price.value} {price.suffix}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {state.errors.experience && <p className="mt-3 text-[12px] text-error">{state.errors.experience}</p>}
    </div>
  );
}

function StepDetails({ experience, state, dispatch, minDate }: StepProps & { experience: Experience; minDate: string }) {
  const { options } = experience;
  const { selection, errors } = state;
  const set = (patch: Partial<BookingSelection>) => dispatch({ type: "selection", patch });

  return (
    <div className="grid gap-[clamp(14px,2.8dvh,28px)]">
      <StepTitle title="Shape your" emphasis="experience." note="Only the options this experience offers are shown." />

      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Date" htmlFor="book-date" error={errors.date}>
          <input
            id="book-date"
            name="date"
            type="date"
            min={minDate || undefined}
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

function StepContact({ state, dispatch }: StepProps) {
  const { contact, errors } = state;
  const method = METHOD_LABEL[contact.method];
  const set = (patch: Partial<Contact>) => dispatch({ type: "contact", patch });

  return (
    <div className="grid gap-[clamp(14px,2.8dvh,28px)]">
      <StepTitle title="How should we" emphasis="reach you?" note="We use this only for this booking." />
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
        <input
          id="book-contact"
          name="value"
          type={method.type}
          autoComplete={method.autoComplete}
          placeholder={method.placeholder}
          value={contact.value}
          onChange={(e) => set({ value: e.target.value })}
          className="field-input"
        />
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
    </div>
  );
}

function StepReview({ experience, state }: { experience: Experience; state: State }) {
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
          {reviewRows(experience, state).map(([term, detail]) => (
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

function reviewRows(experience: Experience, state: State): [string, string][] {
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
  rows.push(["Name", contact.name], [METHOD_LABEL[contact.method].label, contact.value]);
  return rows;
}

/* ───────────────────────────── Pieces ───────────────────────────── */

function StepTitle({ title, emphasis, note }: { title: string; emphasis: string; note?: string }) {
  return (
    <div>
      <h2 className="display-heading mb-2 text-[clamp(36px,min(4.4vw,7dvh),68px)]">
        {title} <em>{emphasis}</em>
      </h2>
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

function SummaryList({ experience, selection, compact }: { experience: Experience; selection: BookingSelection; compact?: boolean }) {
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
  experience: Experience;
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
      <h2 className="display-heading mb-4 text-[clamp(40px,min(5vw,8dvh),80px)]">
        Your reference
        <br />
        <em>{reference}</em>
      </h2>
      <p className="mb-4 inline-flex items-center gap-2 self-start bg-paper-blue px-3 py-2 text-[12px]">
        <span className="size-2 rounded-full bg-copper" aria-hidden="true" />
        {isQuote ? "Awaiting operator quote" : "Awaiting operator confirmation"}
      </p>
      <p className="mb-2 max-w-[56ch] text-[14px] text-ink-700">
        {experience.title} · {formatDate(selection.date)} · {selection.time} · {pluralGuests(selection.guests)}.{" "}
        {isQuote
          ? `The operator will reply by ${channelName(contact.method)} at ${contact.value} with your quote.`
          : `We'll confirm by ${channelName(contact.method)} at ${contact.value}.`}
      </p>
      <p className="micro mb-6 text-ink-700">Concept demonstration — no request was transmitted or stored.</p>
      <div className="no-print flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="button" className="primary-button min-w-[200px]" onClick={() => window.print()}>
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

export function BookingFallback({ children }: { children?: ReactNode }) {
  return (
    <Section className="flex items-center justify-center bg-paper pt-[calc(var(--header-h)*0.82)]">
      <p className="micro text-ink-700">{children ?? "Preparing your booking…"}</p>
    </Section>
  );
}
