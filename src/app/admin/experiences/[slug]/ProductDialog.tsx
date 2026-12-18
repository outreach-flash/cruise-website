"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition, type FocusEvent, type FormEvent, type ReactNode } from "react";
import { RiAddLine, RiCheckboxBlankCircleLine, RiCheckboxCircleFill } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { Select, SelectItem } from "@/components/base/select/select";
import type { ProductRecord } from "@/content/types";
import {
  FIELD_GROUPS, blankProduct, checkNewProduct, copyFromProduct, defaultSource, draftValues, groupOf, missingGroups, prepareNewProduct, readStoredDraft, withDraft,
  type NewProductSection,
} from "@/lib/admin/new-product";
import { parseProductForm, validateProduct, type ValidateProductOptions } from "@/lib/admin/product-form";
import { cx } from "@/utils/cx";
import { addProduct, updateProduct } from "./products/[product]/actions";
import {
  AvailabilityFields, BasicsFields, BookingChoiceFields, BookingCoreFields, FieldsProvider, GuestPreview, HighlightsField, IncludedFields,
  MeetingFields, OperatorFields, PhotoFields, PricingFields, ScheduleField, SpecialPriceFields, StoryFields, readDraft, recordDraft, sameDraft, type Draft,
} from "./products/[product]/fields";
import { useMediaImages } from "./products/[product]/controls";

const BLANK = "blank";
const REQUIRED = FIELD_GROUPS.filter((g) => g.required);
const SECTIONS: [Exclude<NewProductSection, "more">, string, () => ReactNode][] = [
  ["who", "Who & price", () => (<><OperatorFields /><PricingFields /></>)],
  ["guests", "What guests see", () => (<><BasicsFields /><StoryFields /><PhotoFields /></>)],
  ["booking", "Booking", () => <BookingCoreFields />],
  ["meeting", "Meeting point", () => <MeetingFields />],
];

export type DialogDone = { slug: string; title: string; live: boolean };

type Props = {
  experience: string;
  products: ProductRecord[];
  /** Finish mode: the incomplete product to fill in and switch live. Otherwise the dialog adds a product. */
  finish?: ProductRecord;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: (done: DialogDone) => void;
};

/** The add / finish dialog. Its content mounts on open, so each opening starts from the saved draft or the default. */
export function ProductDialog({ isOpen, onOpenChange, ...props }: Props) {
  return (
    <Modal size="full" isOpen={isOpen} onOpenChange={onOpenChange} aria-label={props.finish ? "Finish product" : "Add product"}>
      {({ close }) => <DialogContent {...props} close={close} />}
    </Modal>
  );
}

const storageKey = (experience: string, finish?: ProductRecord) => `waterline:product-draft:${experience}:${finish ? `finish:${finish.slug}` : "new"}`;

function DialogContent({ experience, products, finish, onDone, close }: Omit<Props, "isOpen" | "onOpenChange"> & { close: () => void }) {
  const key = storageKey(experience, finish);
  const fallback = defaultSource(products)?.slug ?? BLANK;
  // Opened in the browser only, so reading storage while initialising is safe.
  const [stored, setStored] = useState(() => readStoredDraft(localStorage.getItem(key)));
  const [source, setSource] = useState(stored?.source ?? fallback);
  const [epoch, setEpoch] = useState(0);

  const record = useMemo(() => {
    const from = products.find((p) => p.slug === source);
    const base = finish ?? (from ? copyFromProduct(from) : blankProduct(experience));
    return stored ? withDraft(base, stored.values) : base;
  }, [finish, products, source, stored, experience]);

  const restart = (next: string) => {
    localStorage.removeItem(key);
    setStored(null);
    setSource(next);
    setEpoch((n) => n + 1);
  };

  const startFrom = finish ? null : (
    <div className="mt-3 flex flex-wrap items-end gap-3">
      <Select
        label="Start from"
        className="min-w-64"
        selectedKey={source}
        onSelectionChange={(k) => k != null && String(k) !== source && restart(String(k))}
      >
        {orderForPicker(products).map((p) => (
          <SelectItem key={p.slug} id={p.slug}>{`${p.title || "Untitled product"}${p.company ? `, ${p.company}` : ""} (copy)`}</SelectItem>
        ))}
        <SelectItem id={BLANK}>Blank</SelectItem>
      </Select>
      {stored && (
        <Button variant="ghost" size="small" onClick={() => restart(fallback)}>
          Start over
        </Button>
      )}
    </div>
  );

  return (
    <Body
      key={`${source}:${epoch}`}
      record={record}
      source={source}
      experience={experience}
      finish={finish}
      storageKey={key}
      restored={!!stored}
      header={
        <ModalHeader
          title={finish ? `Finish ${finish.title || "this product"}` : "Add product"}
          description={
            finish
              ? "Fill in what is missing, then switch it live."
              : stored
                ? "Picked up where you left off."
                : source === BLANK
                  ? "Start from scratch. Everything below is needed before it can be added."
                  : "A copy of the product below, without its name and company. Change what differs."
          }
        >
          {startFrom}
        </ModalHeader>
      }
      onDone={(done) => {
        localStorage.removeItem(key);
        close();
        onDone(done);
      }}
    />
  );
}

/** "Start from" options in catalog order (featured, own, sortOrder), the same order the default is picked from. */
const orderForPicker = (products: ProductRecord[]) => {
  const first = defaultSource(products);
  return first ? [first, ...products.filter((p) => p !== first)] : products;
};

type BodyProps = {
  record: ProductRecord;
  /** What the draft started from: a product slug or "blank". Saved with the draft. */
  source: string;
  experience: string;
  finish?: ProductRecord;
  storageKey: string;
  restored: boolean;
  header: ReactNode;
  onDone: (done: DialogDone) => void;
};

function Body({ record, source, experience, finish, storageKey, header, onDone }: BodyProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const done = useRef(false);
  const summaryId = useId();
  const [unit, setUnit] = useState<string>(record.price.unit);
  const [draft, setDraft] = useState<Draft>(() => recordDraft(record));
  // Uploaded photos count as valid choices; the list grows when one is uploaded in this dialog.
  const media = useMediaImages();
  const [errors, setErrors] = useState<Record<string, string>>(() => check(record, finish, media));
  const [serverErrors, setServerErrors] = useState<Record<string, string>>();
  const [message, setMessage] = useState("");
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [pending, start] = useTransition();

  // Finish mode shows only the sections that held a missing field when it opened (stable while the user types).
  const [shown] = useState(() => (finish ? new Set(missingGroups(check(record, finish, media)).map((g) => g.section)) : null));
  const visible = (s: NewProductSection) => !shown || shown.has(s);

  const missing = missingGroups(errors);
  const missingRequired = missing.filter((g) => g.required);
  const blocked = missing.length > 0;

  const err = (name: string) => {
    const g = groupOf(name)?.id;
    if (!g || !touched.has(g)) return undefined;
    return errors[name] ?? serverErrors?.[name];
  };

  // Re-check, redraw the preview and save the draft whenever the form changes, the same signals the edit page watches.
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const measure = () => {
      const data = new FormData(form);
      const r = finish ? checkFinish(finish, data, media) : checkNewProduct(data, false, media);
      setErrors((prev) => {
        const next = r.ok ? {} : r.errors;
        return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
      });
      const d = readDraft(form, recordDraft(record));
      setDraft((prev) => (sameDraft(prev, d) ? prev : d));
      // Once added or finished, the draft is gone for good: the closing form must not write it back.
      if (done.current) return;
      try {
        localStorage.setItem(storageKey, JSON.stringify({ source, values: draftValues(data) }));
      } catch {
        // Storage full or blocked: the draft just is not kept.
      }
    };
    let raf = 0;
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    const mo = new MutationObserver(schedule);
    const t = window.setTimeout(() => {
      measure();
      mo.observe(form, { subtree: true, childList: true, attributes: true, attributeFilter: ["value"] });
    }, 0);
    form.addEventListener("input", schedule);
    form.addEventListener("change", schedule);
    return () => {
      window.clearTimeout(t);
      cancelAnimationFrame(raf);
      mo.disconnect();
      form.removeEventListener("input", schedule);
      form.removeEventListener("change", schedule);
    };
  }, [finish, record, source, storageKey, media]);

  // A field shows its error once the user has left it.
  const onBlur = (e: FocusEvent<HTMLFormElement>) => {
    const el = e.target as unknown as HTMLInputElement;
    const box = el.closest("[data-field]");
    // Moving between the parts of one control (photo tiles, list rows) is not leaving it.
    if (box && e.relatedTarget && box.contains(e.relatedTarget)) return;
    const name = el.name && !el.name.startsWith("ui-") ? el.name : (el.closest<HTMLElement>("[data-field]")?.dataset.field ?? "");
    const g = groupOf(name)?.id;
    if (g && !touched.has(g)) setTouched((t) => new Set(t).add(g));
  };

  const focusField = (key: string) => {
    const form = formRef.current;
    if (!form) return;
    const named = form.querySelector<HTMLElement>(`[name="${CSS.escape(key)}"]`);
    const box =
      named?.closest<HTMLElement>("[data-field]") ??
      [...form.querySelectorAll<HTMLElement>("[data-field]")].find((b) => key === b.dataset.field || key.startsWith(`${b.dataset.field}.`));
    const target =
      named && !(named instanceof HTMLInputElement && named.type === "hidden")
        ? named
        : box?.querySelector<HTMLElement>("input:not([type=hidden]):not([disabled]), textarea:not([disabled]), button:not([disabled])");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (target ?? box)?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    target?.focus({ preventScroll: true });
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (blocked || pending) return;
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const data = new FormData(e.currentTarget, submitter);
    const live = finish ? true : data.get("intent") === "live";
    if (finish) data.set("enabled", "true");
    start(async () => {
      const r = finish ? await updateProduct(experience, finish.slug, undefined, data) : await addProduct(experience, data);
      if (r?.ok) {
        done.current = true;
        onDone({ slug: "slug" in r ? r.slug : finish!.slug, title: "title" in r ? r.title : finish!.title, live });
        return;
      }
      setServerErrors(r?.errors);
      setTouched(new Set(FIELD_GROUPS.map((g) => g.id)));
      setMessage(r?.message ?? "Could not save it. Try again.");
    });
  };

  const summary = pending
    ? "Saving…"
    : message && !blocked
      ? message
      : blocked
        ? `${missing.length} left: ${missing.map((g) => g.label.toLowerCase()).join(", ")}`
        : finish
          ? "Everything is filled in. Ready to go live."
          : "Everything is filled in. Ready to add.";

  return (
    <form ref={formRef} noValidate onSubmit={submit} onBlur={onBlur} className="flex min-h-0 flex-1 flex-col gap-2">
      {header}
      <ModalBody className="py-4">
        <FieldsProvider value={{ record, can: () => true, err, unit, setUnit, markOptional: true }}>
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="grid min-w-0 content-start gap-4">
              {SECTIONS.filter(([id]) => visible(id)).map(([id, title, render], i) => (
                <DialogSection key={id} id={id} n={i + 1} title={title}>
                  {render()}
                </DialogSection>
              ))}
              {visible("more") && (
                <details className="group/more rounded-3xl border border-border-button-default" open={!!shown?.has("more")}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-3xl px-5 py-4 text-headline-medium text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring">
                    More details (optional)
                    <RiAddLine className="size-5 shrink-0 text-foreground-icon-secondary transition-transform group-open/more:rotate-45 motion-reduce:transition-none" aria-hidden />
                  </summary>
                  <div className="grid content-start gap-5 px-5 pb-5">
                    <HighlightsField />
                    <ScheduleField />
                    <IncludedFields />
                    <Optional title="Special prices"><SpecialPriceFields /></Optional>
                    <BookingChoiceFields />
                    <Optional title="Booking window and blocked dates"><AvailabilityFields /></Optional>
                  </div>
                </details>
              )}
            </div>

            <aside className="hidden content-start gap-5 lg:sticky lg:top-0 lg:grid" aria-label="Preview and checklist">
              <div>
                <p className="m-0 mb-2 text-caption-1-semibold text-text-secondary">How guests see it</p>
                <GuestPreview draft={draft} record={record} />
              </div>
              <div>
                <p className="m-0 mb-2 text-caption-1-semibold text-text-secondary">
                  Needed to go live: {REQUIRED.length - missingRequired.length} of {REQUIRED.length}
                </p>
                <ul className="m-0 grid list-none gap-1 p-0">
                  {REQUIRED.map((g) => {
                    const left = missing.find((m) => m.id === g.id);
                    return (
                      <li key={g.id}>
                        {left ? (
                          <button
                            type="button"
                            onClick={() => focusField(left.key)}
                            className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-start text-body-2-medium text-text-primary outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                          >
                            <RiCheckboxBlankCircleLine className="size-4 shrink-0 text-foreground-icon-tertiary" aria-hidden />
                            {g.label}
                            <span className="sr-only">, missing. Go to field.</span>
                          </button>
                        ) : (
                          <span className="flex items-center gap-2 px-2 py-1 text-body-2-regular text-text-tertiary">
                            <RiCheckboxCircleFill className="size-4 shrink-0 text-accent-500" aria-hidden />
                            {g.label}
                            <span className="sr-only">, done</span>
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </aside>
          </div>
        </FieldsProvider>
      </ModalBody>
      <ModalFooter className="border-t border-separator-border pt-4">
        <p id={summaryId} role="status" className={cx("m-0 me-auto text-body-2-regular text-text-secondary", message && !blocked && "text-text-error-primary")}>
          {summary}
        </p>
        {finish ? (
          <Button type="submit" name="intent" value="live" disabled={blocked || pending} aria-describedby={summaryId}>
            Finish &amp; go live
          </Button>
        ) : (
          <>
            <Button type="submit" variant="secondary" name="intent" value="hidden" disabled={blocked || pending} aria-describedby={summaryId}>
              Add hidden
            </Button>
            <Button type="submit" name="intent" value="live" disabled={blocked || pending} aria-describedby={summaryId}>
              Add &amp; go live
            </Button>
          </>
        )}
      </ModalFooter>
    </form>
  );
}

function DialogSection({ id, n, title, children }: { id: string; n: number; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`pd-${id}`} className="grid content-start gap-5 rounded-3xl border border-border-button-default p-5">
      <h3 id={`pd-${id}`} className="m-0 text-headline-medium text-text-primary">
        <span className="me-2 text-text-tertiary">{n}.</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

const Optional = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="grid content-start gap-2">
    <h4 className="m-0 text-body-medium text-text-primary">{title} (optional)</h4>
    {children}
  </div>
);

/** The finish check: the form's values over the stored product, as the update path will merge them. */
type Media = ValidateProductOptions["media"];

function checkFinish(record: ProductRecord, data: FormData, media: Media) {
  return validateProduct({ ...record, ...parseProductForm(data), enabled: true }, { draft: false, media });
}

/** The first-render check, before the form exists: the record itself. */
function check(record: ProductRecord, finish: ProductRecord | undefined, media: Media) {
  const r = validateProduct(finish ? { ...record, enabled: true } : prepareNewProduct(record), { draft: false, media });
  return r.ok ? {} : r.errors;
}
