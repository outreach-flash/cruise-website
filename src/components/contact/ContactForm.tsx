"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Field } from "@/components/forms/Field";
import { createReference } from "@/lib/booking/reference";
import { enquirySchema, fieldErrors } from "@/lib/booking/schema";

type Values = { name: string; reply: string; message: string; reference: string };
type Receipt = { id: string; receivedAt: string; values: Values };

/** PRD §5: name, reply details, message, optional booking reference → a receipt. */
export function ContactForm() {
  const [values, setValues] = useState<Values>({ name: "", reply: "", message: "", reference: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const receiptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (receipt) receiptRef.current?.focus();
  }, [receipt]);

  const update = (key: keyof Values, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = enquirySchema.safeParse(values);
    if (!parsed.success) {
      const next = fieldErrors(parsed.error);
      setErrors(next);
      const first = Object.keys(next)[0];
      if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setReceipt({
      id: createReference("ENQ"),
      receivedAt: new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date()),
      values,
    });
  };

  if (receipt) {
    return (
      <div ref={receiptRef} tabIndex={-1} role="status" className="outline-none">
        <span aria-hidden="true" className="mb-4 grid size-[46px] place-items-center rounded-full border border-copper text-[20px] text-copper">
          ✓
        </span>
        <p className="eyebrow mb-1 text-ink-700">Enquiry receipt</p>
        <p className="mb-4 font-display text-[clamp(30px,5dvh,40px)] leading-none">{receipt.id}</p>
        <dl className="m-0 text-[13px]">
          {[
            ["Received", receipt.receivedAt],
            ["From", receipt.values.name],
            ["Reply to", receipt.values.reply],
            ...(receipt.values.reference ? [["Booking", receipt.values.reference.toUpperCase()]] : []),
          ].map(([term, detail]) => (
            <div key={term} className="flex justify-between gap-4 border-b border-mist py-2">
              <dt className="text-ink-700">{term}</dt>
              <dd className="m-0 text-right">{detail}</dd>
            </div>
          ))}
        </dl>
        <p className="mb-1 mt-4 line-clamp-3 text-[13px] text-ink-700">“{receipt.values.message}”</p>
        <p className="micro mb-4 text-ink-700">Concept demonstration — this enquiry was not sent.</p>
        <button
          type="button"
          className="ghost-button"
          onClick={() => {
            setReceipt(null);
            setValues({ name: "", reply: "", message: "", reference: "" });
          }}
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <form ref={formRef} noValidate onSubmit={onSubmit} className="grid gap-[clamp(10px,2.2dvh,22px)]" aria-label="Enquiry form">
      <Field label="Your name" htmlFor="enquiry-name" error={errors.name}>
        <input id="enquiry-name" name="name" autoComplete="name" value={values.name} onChange={(e) => update("name", e.target.value)} className="field-input" />
      </Field>
      <Field label="Email or phone for our reply" htmlFor="enquiry-reply" error={errors.reply}>
        <input id="enquiry-reply" name="reply" autoComplete="email" value={values.reply} onChange={(e) => update("reply", e.target.value)} className="field-input" />
      </Field>
      <Field label="Message" htmlFor="enquiry-message" error={errors.message}>
        <textarea
          id="enquiry-message"
          name="message"
          rows={3}
          value={values.message}
          onChange={(e) => update("message", e.target.value)}
          className="field-input min-h-[clamp(48px,9dvh,110px)] resize-y"
        />
      </Field>
      <Field label="Booking reference" htmlFor="enquiry-reference" error={errors.reference} optional>
        <input
          id="enquiry-reference"
          name="reference"
          placeholder="WL-7K3QX9"
          value={values.reference}
          onChange={(e) => update("reference", e.target.value)}
          className="field-input uppercase placeholder:normal-case"
        />
      </Field>
      <button type="submit" className="primary-button mt-1 w-full">
        Send enquiry <span aria-hidden="true">→</span>
      </button>
    </form>
  );
}
