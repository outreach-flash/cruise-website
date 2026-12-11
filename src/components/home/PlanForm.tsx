"use client";

import clsx from "clsx";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Field } from "@/components/forms/Field";
import { Section } from "@/components/layout/Section";
import type { Experience } from "@/content/types";
import { formatDate, formatMoney, pluralGuests } from "@/lib/booking/format";
import { useTodayISO } from "@/lib/booking/useTodayISO";
import { priceBooking } from "@/lib/booking/pricing";
import { createReference } from "@/lib/booking/reference";
import { fieldErrors, planSchema } from "@/lib/booking/schema";
import { usePlan } from "./PlanProvider";

export interface PlanOption {
  slug: string;
  label: string;
  experience: Experience;
}

/** Mobile/tablet: the form becomes a 3-step mini wizard so it fits one viewport. */
const STEPS = [
  { title: "Experience", fields: ["experience", "date", "guests"] },
  { title: "Your details", fields: ["name", "email"] },
  { title: "Anything else", fields: ["notes"] },
] as const;

type Values = { date: string; guests: number; name: string; email: string; notes: string };

export function PlanSection({ options }: { options: PlanOption[] }) {
  return (
    <Section
      id="plan"
      aria-labelledby="plan-title"
      className="flex flex-col bg-paper-blue section-pad pb-[clamp(16px,4.5dvh,56px)] pt-[calc(var(--header-h)+clamp(12px,4.5dvh,56px))]"
    >
      <div className="mb-[clamp(14px,3.5dvh,64px)] grid items-end gap-[8vw] lg:grid-cols-[1.4fr_.6fr]">
        <div>
          <p className="eyebrow mb-[clamp(10px,2.5dvh,30px)] text-ink-700">Your concierge, in one place</p>
          <h2 id="plan-title" className="display-heading text-[clamp(40px,min(7vw,9dvh),112px)]">
            Your evening,
            <br />
            <em>arranged.</em>
          </h2>
        </div>
        <p className="mb-[5px] max-w-[390px] text-ink-700 max-lg:hidden short:hidden">
          Start with the essentials. In the full product, your request goes to the operator for availability
          confirmation.
        </p>
      </div>
      <PlanForm options={options} />
    </Section>
  );
}

function PlanForm({ options }: { options: PlanOption[] }) {
  const { experience: selected, setExperience } = usePlan();
  const [values, setValues] = useState<Values>({ date: "", guests: 2, name: "", email: "", notes: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const [reference, setReference] = useState<string | null>(null);
  const minDate = useTodayISO();
  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLDivElement>(null);

  const current = options.find((option) => option.slug === selected) ?? options[0];
  const experience = current.experience;
  const { min, max } = experience.options.guests;
  const guests = Math.min(max, Math.max(min, values.guests));
  const guestChoices = Array.from({ length: max - min + 1 }, (_, i) => min + i);

  const price = priceBooking(experience, {
    date: values.date,
    time: "",
    durationId: "",
    packageId: experience.options.package?.choices[0]?.id ?? "",
    extras: [],
    guests,
  });
  const priceText =
    price.kind === "quote" ? "Price on request" : `${formatMoney(price.total, price.currency)} for ${pluralGuests(guests)}`;

  useEffect(() => {
    if (reference) successRef.current?.focus();
  }, [reference]);

  const update = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  /** Validate everything; report only the errors for `fields` (all when omitted). */
  const validate = (fields?: readonly string[]): string | null => {
    const parsed = planSchema(minDate).safeParse({ experience: current.slug, ...values, guests });
    if (parsed.success) {
      setErrors({});
      return null;
    }
    const all = fieldErrors(parsed.error);
    const relevant = fields ? Object.fromEntries(Object.entries(all).filter(([key]) => fields.includes(key))) : all;
    setErrors(relevant);
    const first = Object.keys(relevant)[0] ?? null;
    if (first) requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus());
    return first;
  };

  const next = () => {
    if (!validate(STEPS[step].fields)) setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const firstError = validate();
    if (firstError) {
      const errorStep = STEPS.findIndex((s) => (s.fields as readonly string[]).includes(firstError));
      if (errorStep >= 0) setStep(errorStep);
      return;
    }
    setReference(createReference());
  };

  const onStep = (index: number) => clsx(step !== index && "max-lg:hidden");

  if (reference) {
    return (
      <div className="mx-auto flex w-full max-w-[900px] flex-1 flex-col justify-center">
        <div
          ref={successRef}
          tabIndex={-1}
          role="status"
          className="flex items-center gap-[26px] border border-mist bg-paper p-9 outline-none max-md:flex-col max-md:items-start max-md:p-[26px]"
        >
          <span aria-hidden="true" className="grid size-[52px] flex-none place-items-center rounded-full border border-copper text-[24px] text-copper">
            ✓
          </span>
          <div className="flex-1">
            <p className="eyebrow text-ink-700">Request preview ready</p>
            <h3 className="my-1.5 font-display text-[34px] font-normal leading-tight">Your day is taking shape.</h3>
            <p className="mb-1.5">
              {experience.title} for {pluralGuests(guests)} · Reference {reference}.
            </p>
            <small className="text-ink-700">This is a design preview, not a confirmed booking.</small>
          </div>
          <div className="flex flex-col items-start gap-1">
            <Link href={`/book?experience=${experience.slug}`} className="primary-button min-w-[240px]">
              Continue to full booking <span aria-hidden="true">→</span>
            </Link>
            <button
              type="button"
              className="ghost-button"
              onClick={() => {
                setReference(null);
                setStep(0);
              }}
            >
              Edit request
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto grid min-h-0 w-full max-w-[1240px] flex-1 grid-cols-1 gap-[8vw] lg:grid-cols-[1.15fr_.7fr]">
      <form ref={formRef} noValidate onSubmit={onSubmit} className="flex min-h-0 flex-col" aria-label="Plan your experience">
        <p className="micro mb-4 text-ink-700 lg:hidden" aria-live="polite">
          Step {step + 1} of {STEPS.length} · {STEPS[step].title}
        </p>

        <div className="grid grid-cols-2 content-start gap-x-6 gap-y-[clamp(10px,2.2dvh,26px)] max-[390px]:grid-cols-1">
          <Field className={clsx("col-span-full", onStep(0))} label="Experience" htmlFor="plan-experience" error={errors.experience}>
            <select
              id="plan-experience"
              name="experience"
              value={current.slug}
              onChange={(e) => setExperience(e.target.value)}
              className="field-input cursor-pointer"
            >
              {options.map((option) => (
                <option key={option.slug} value={option.slug}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
          <Field className={onStep(0)} label="Preferred date" htmlFor="plan-date" error={errors.date}>
            <input
              id="plan-date"
              name="date"
              type="date"
              min={minDate || undefined}
              value={values.date}
              onChange={(e) => update("date", e.target.value)}
              className="field-input"
            />
          </Field>
          <Field className={onStep(0)} label="Guests" htmlFor="plan-guests" error={errors.guests}>
            <select
              id="plan-guests"
              name="guests"
              value={guests}
              onChange={(e) => update("guests", Number(e.target.value))}
              className="field-input cursor-pointer"
            >
              {guestChoices.map((n) => (
                <option key={n} value={n}>
                  {pluralGuests(n)}
                </option>
              ))}
            </select>
          </Field>
          <Field className={onStep(1)} label="Your name" htmlFor="plan-name" error={errors.name}>
            <input
              id="plan-name"
              name="name"
              autoComplete="name"
              placeholder="Alex Morgan"
              value={values.name}
              onChange={(e) => update("name", e.target.value)}
              className="field-input"
            />
          </Field>
          <Field className={onStep(1)} label="Email address" htmlFor="plan-email" error={errors.email}>
            <input
              id="plan-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="alex@example.com"
              value={values.email}
              onChange={(e) => update("email", e.target.value)}
              className="field-input"
            />
          </Field>
          <Field className={clsx("col-span-full", onStep(2))} label="Anything we should know?" htmlFor="plan-notes" optional>
            <textarea
              id="plan-notes"
              name="notes"
              rows={2}
              placeholder="A birthday, preferred menu, mobility needs…"
              value={values.notes}
              onChange={(e) => update("notes", e.target.value)}
              className="field-input min-h-[clamp(40px,6.5dvh,90px)] resize-y"
            />
          </Field>
        </div>

        <div className="mt-[clamp(12px,2.6dvh,32px)] flex flex-wrap items-center gap-x-6 gap-y-2">
          {step > 0 && (
            <button type="button" className="ghost-button lg:hidden" onClick={() => setStep((s) => s - 1)}>
              <span aria-hidden="true">←</span> Back
            </button>
          )}
          {step < STEPS.length - 1 && (
            <button type="button" className="primary-button min-w-[200px] lg:hidden" onClick={next}>
              Continue <span aria-hidden="true">→</span>
            </button>
          )}
          <button
            type="submit"
            className={clsx("primary-button min-w-[265px] max-sm:min-w-0 max-sm:flex-1", step < STEPS.length - 1 && "max-lg:hidden")}
          >
            Preview booking request <span aria-hidden="true">→</span>
          </button>
          <p className="m-0 basis-full text-[10px] text-ink-700 lg:max-w-[24ch] lg:basis-auto">
            Concept demonstration only. No request is transmitted or stored.
          </p>
        </div>

        {/* Compact summary bar (mobile / tablet) */}
        <div className="mt-auto flex items-baseline justify-between gap-4 border-t border-mist pt-3 text-[12px] lg:hidden" aria-live="polite">
          <span className="min-w-0 truncate">
            <strong className="font-display text-[18px] font-normal">{experience.title}</strong> · {pluralGuests(guests)}
          </span>
          <span className="whitespace-nowrap">{priceText}</span>
        </div>
      </form>

      <aside
        aria-labelledby="summary-title"
        className="self-start bg-paper p-[clamp(20px,3.5dvh,34px)] shadow-[0_22px_60px_color-mix(in_oklch,var(--color-ink-950)_8%,transparent)] max-lg:hidden"
      >
        <p className="eyebrow text-ink-700">Your itinerary</p>
        <h3 id="summary-title" className="mb-[clamp(12px,2.6dvh,24px)] mt-3.5 font-display text-[36px] font-normal leading-none">
          {experience.title}
        </h3>
        <div className="relative mb-5 h-[clamp(0px,13dvh,170px)] overflow-hidden xshort:hidden">
          <Image src={experience.image.src} alt={experience.image.alt} fill sizes="30vw" className="object-cover" />
        </div>
        <dl className="m-0 text-[12px]">
          {[
            ["Date", values.date ? formatDate(values.date) : "Choose a date"],
            ["Party", pluralGuests(guests)],
            ["Guide price", priceText],
          ].map(([term, detail]) => (
            <div key={term} className="flex justify-between gap-5 border-b border-mist py-3 [@media(max-height:950px)]:py-2">
              <dt className="text-ink-700">{term}</dt>
              <dd className="m-0 text-right">{detail}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-[clamp(12px,2.6dvh,24px)] flex gap-3">
          <span aria-hidden="true" className="grid size-5 flex-none place-items-center rounded-full border border-ink-700 font-display leading-none">
            i
          </span>
          <p className="m-0 text-[10px] leading-[1.55] text-ink-700">
            <strong className="font-semibold text-ink-950">Request first, confirm next.</strong>
            <br />
            You receive a reference immediately; the operator confirms availability afterward.
          </p>
        </div>
      </aside>
    </div>
  );
}
