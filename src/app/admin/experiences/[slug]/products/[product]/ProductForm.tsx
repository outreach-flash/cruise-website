"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import type { ProductRecord } from "@/content/types";
import { useHydrated } from "@/lib/useHydrated";
import { Button } from "@/components/base/buttons/button";
import { toast } from "@/components/base/toast/toast";
import type { UpdateState } from "../../actions";
import {
  AvailabilityFields, BasicsFields, BookingChoiceFields, BookingCoreFields, FieldsProvider, GuestPreview, HighlightsField, IncludedFields,
  MeetingFields, OperatorFields, PhotoFields, PricingFields, ScheduleField, SpecialPriceFields, StoryFields, readDraft, recordDraft, sameDraft, type Draft,
} from "./fields";

type Props = {
  record: ProductRecord;
  editable: string[];
  action: (prev: UpdateState, form: FormData) => Promise<UpdateState>;
  undo: (previous: Record<string, unknown>) => Promise<UpdateState>;
};

/** Decisions come first (they change what guests can book), then the words and photos. */
const DECIDE = [["operator", "Operator"], ["pricing", "Pricing"], ["special", "Special prices"], ["availability", "Availability"], ["options", "Booking options"]] as const;
const CONTENT = [
  ["basics", "Basics"], ["story", "Story"], ["included", "Included"], ["schedule", "Schedule"],
  ["meeting", "Meeting point"], ["photos", "Photos"],
] as const;
const LABELS = new Map<string, string>([...DECIDE, ...CONTENT]);
const SECTION_IDS: string[] = [...DECIDE, ...CONTENT].map(([id]) => id);

/** Which section a validation error key belongs to, so the rail can flag it and the page can jump to it. */
const KEY_SECTION: Record<string, string> = {
  title: "basics", tripType: "basics", duration: "basics", location: "basics", highlight: "basics", company: "operator", own: "operator",
  description: "story", overview: "story", highlights: "story", inclusions: "included", exclusions: "included", policies: "included",
  schedule: "schedule", meetingPoint: "meeting", image: "photos", gallery: "photos",
  enabled: "availability", bookingOpensOn: "availability", bookingClosesOn: "availability", blockedDates: "availability",
  price: "pricing", priceRules: "special", bookingMode: "pricing", options: "options",
};

/** One line per section: the form's current values, so "changed" is just "differs from when the page loaded". */
function signatures(form: HTMLFormElement) {
  const sig = new Map<string, string>();
  for (const el of Array.from(form.elements) as HTMLInputElement[]) {
    if (!el.name || el.disabled || el.name.startsWith("ui-")) continue;
    if ((el.type === "checkbox" || el.type === "radio") && !el.checked) continue;
    const id = el.closest("section[id]")?.id;
    if (id) sig.set(id, `${sig.get(id) ?? ""}${el.name}\u0001${el.value}\u0002`);
  }
  return sig;
}


/** Lets each Section show its own Discard button and remount its controls (their state lives inside them). */
const SectionCtx = createContext<{ dirty: string[]; epochs: Record<string, number>; discard: (id: string) => void; busy: boolean }>({
  dirty: [], epochs: {}, discard: () => {}, busy: false,
});

function Section({ id, title, hint, locked, children }: { id: string; title: string; hint: string; locked?: boolean; children: ReactNode }) {
  const { dirty, epochs, discard, busy } = useContext(SectionCtx);
  return (
    <section id={id} className="adm-card grid scroll-mt-6 content-start gap-5 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="m-0 flex items-center gap-2 text-headline-semibold text-text-primary">
            {title}
            {locked && <span className="adm-lock">Owner only</span>}
          </h2>
          <p className="m-0 mt-1 text-body-regular text-text-secondary">{hint}</p>
        </div>
        {dirty.includes(id) && (
          <Button variant="secondary" size="small" className="adm-reveal flex-none" onClick={() => discard(id)} disabled={busy}>
            Discard changes
          </Button>
        )}
      </div>
      <div key={epochs[id] ?? 0} className="grid content-start gap-5">
        {children}
      </div>
    </section>
  );
}

const GROUPS = [["Decide", DECIDE], ["Content", CONTENT]] as const;

const errorSections = (errors?: Record<string, string>) =>
  new Set<string>(Object.keys(errors ?? {}).map((k) => KEY_SECTION[k.split(".")[0]]).filter(Boolean));

export function ProductForm({ record, editable, action, undo }: Props) {
  const [result, setResult] = useState<UpdateState>();
  const [pending, startSave] = useTransition();
  const [epoch, setEpoch] = useState(0);
  const [epochs, setEpochs] = useState<Record<string, number>>({});
  const [dirty, setDirty] = useState<string[]>([]);
  const [active, setActive] = useState<string>(DECIDE[0][0]);
  const [draft, setDraft] = useState<Draft>(() => recordDraft(record));
  const formRef = useRef<HTMLFormElement>(null);
  const baseline = useRef(new Map<string, string>());
  // Save is a client handler (no progressive enhancement), so it cannot run until hydration finishes.
  const hydrated = useHydrated();
  // A saved or discarded form remounts its body: the controls keep their own state, so a fresh key is the reset.
  const bodyKey = `${record.updatedAt}:${epoch}`;
  const errSecs = useMemo(() => errorSections(result?.errors), [result]);
  const can = (field: string) => editable.includes(field);
  const err = (name: string) => result?.errors?.[name];
  const [unit, setUnit] = useState<string>(record.price.unit);

  const lockedIds = new Set<string>([
    ...(can("company") ? [] : ["operator"]), ...(can("price") ? [] : ["pricing"]), ...(can("priceRules") ? [] : ["special"]), ...(can("bookingOpensOn") ? [] : ["availability"]), ...(can("options") ? [] : ["options"]),
  ]);
  const changedNames = dirty.map((id) => LABELS.get(id) ?? id).join(", ");
  const saved = !!result?.ok && !!result.changed?.length && dirty.length === 0;
  const label = pending ? "Saving…" : saved ? "Saved" : "Save changes";

  const discard = () => {
    setEpoch((n) => n + 1);
    setUnit(record.price.unit);
    setResult(undefined);
  };
  const discardSection = (id: string) => {
    setEpochs((e) => ({ ...e, [id]: (e[id] ?? 0) + 1 }));
    if (id === "pricing") setUnit(record.price.unit);
  };
  const revert = (previous: Record<string, unknown>) =>
    startSave(async () => {
      const r = await undo(previous);
      setResult(undefined);
      if (r?.ok) toast.success("Reverted."); else toast.error(r?.message ?? "Could not undo.");
    });
  const submit = (form: HTMLFormElement) => {
    if (!dirty.length) return;
    const data = new FormData(form);
    startSave(async () => {
      const r = await action(undefined, data);
      setResult(r);
      if (r?.ok && r.changed?.length) {
        const n = r.changed.length;
        toast.success(`Saved ${n} ${n === 1 ? "field" : "fields"}.`, { actions: [{ label: "Undo", onClick: () => revert(r.previous ?? {}) }] });
      }
    });
  };

  // Measure what changed: a baseline of every section's values, taken once the controls have filled their hidden inputs.
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const measure = () => {
      const now = signatures(form);
      const changed = SECTION_IDS.filter((id) => (now.get(id) ?? "") !== (baseline.current.get(id) ?? ""));
      setDirty((prev) => (prev.join() === changed.join() ? prev : changed));
      setDraft((prev) => {
        const next = readDraft(form, prev);
        return sameDraft(prev, next) ? prev : next;
      });
      form.querySelectorAll("section[id]").forEach((sec) => sec.toggleAttribute("data-dirty", changed.includes(sec.id)));
    };
    let raf = 0;
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    const mo = new MutationObserver(schedule);
    const t = window.setTimeout(() => {
      baseline.current = signatures(form);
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
  }, [bodyKey]);

  // Scroll-spy for the rail.
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id);
      },
      { rootMargin: "-8% 0px -80% 0px" },
    );
    form.querySelectorAll("section[id]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [bodyKey]);

  // Flag sections with errors, and when a save is rejected bring the first error field into view and focus it.
  useEffect(() => {
    formRef.current?.querySelectorAll("section[id]").forEach((sec) => sec.toggleAttribute("data-error", errSecs.has(sec.id)));
  });
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const key = Object.keys(result?.errors ?? {})[0];
    const el = key ? formRef.current?.querySelector<HTMLElement>(`[name="${key}"]`) : undefined;
    // List and composite controls mirror their value into a hidden input, which cannot take focus:
    // land on the first editable control in the same section instead.
    const field =
      el instanceof HTMLInputElement && el.type === "hidden"
        ? el.closest("section")?.querySelector<HTMLElement>("input:not([type=hidden]):not([disabled]), textarea:not([disabled])")
        : el;
    if (field) {
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      return;
    }
    const first = SECTION_IDS.find((id) => errSecs.has(id));
    if (first) document.getElementById(first)?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, [errSecs, result]);

  // Leaving with unsaved edits asks first; Ctrl/Cmd+S saves.
  useEffect(() => {
    if (!dirty.length) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget);
      }}
      className="adm-edit adm-rise"
      style={{ "--i": 3 } as CSSProperties}
    >
      <aside className="adm-rail">
        <nav aria-label="Sections">
          {GROUPS.map(([group, items]) => (
            <div key={group} className="adm-rail-group">
              <p className="adm-rail-h">{group}</p>
              {items.map(([id, name]) => (
                <a
                  key={id}
                  href={`#${id}`}
                  onClick={() => setActive(id)}
                  className="adm-rail-link"
                  aria-current={active === id ? "location" : undefined}
                  data-dirty={dirty.includes(id) || undefined}
                  data-error={errSecs.has(id) || undefined}
                >
                  <span>{name}</span>
                  {lockedIds.has(id) && <span className="adm-lock" title="Only an owner can change this">Owner</span>}
                  <span className="adm-rail-dot" aria-hidden="true" />
                  {dirty.includes(id) && <span className="sr-only">, has unsaved changes</span>}
                  {errSecs.has(id) && <span className="sr-only">, has errors</span>}
                </a>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <SectionCtx value={{ dirty, epochs, discard: discardSection, busy: pending }}>
      <div key={bodyKey} className="adm-edit-body">
      <FieldsProvider value={{ record, can, err, unit, setUnit }}>
      <Section id="operator" title="Operator" hint="Who runs this product. Only staff see this; guests never do." locked={!can("company")}>
        <OperatorFields />
      </Section>

      <Section id="pricing" title="Pricing" hint="How guests are charged." locked={!can("price")}>
        <PricingFields />
      </Section>

      <Section id="special" title="Special prices" hint="A different base price on certain dates, such as New Year's Eve. The first matching rule wins; packages and extras keep their prices." locked={!can("priceRules")}>
        <SpecialPriceFields />
      </Section>

      <Section id="availability" title="Availability" hint="When guests can book. Visibility is the Live switch at the top of the page." locked={!can("bookingOpensOn")}>
        <AvailabilityFields />
      </Section>

      <Section id="options" title="Booking options" hint="What guests choose when they book." locked={!can("options")}>
        <BookingCoreFields />
        <BookingChoiceFields />
      </Section>

      <Section id="basics" title="Basics" hint="Names and short facts shown on cards and at the top of the page.">
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
        <BasicsFields />
        <aside className="xl:sticky xl:top-4">
          <p className="m-0 mb-2 text-caption-1-semibold text-text-secondary">How guests see it</p>
          <GuestPreview draft={draft} record={record} />
        </aside>
        </div>
      </Section>

      <Section id="story" title="Story" hint="What guests read to decide.">
        <StoryFields />
        <HighlightsField />
      </Section>

      <Section id="included" title="Included" hint="What the price covers, and what it does not. Press Enter to add the next line.">
        <IncludedFields />
      </Section>

      <Section id="schedule" title="Schedule" hint="How the trip unfolds, in order. The first box can be a time or something like −20 min.">
        <ScheduleField />
      </Section>

      <Section id="meeting" title="Meeting point" hint="Where guests find you.">
        <MeetingFields />
      </Section>

      <Section id="photos" title="Photos" hint="Pick from the site's photo library.">
        <PhotoFields />
      </Section>
      </FieldsProvider>

      </div>
      </SectionCtx>

      <div className="adm-savebar" role="region" aria-label="Save changes">
        <p className="adm-savebar-text" role="status">
          {pending ? (
            "Saving…"
          ) : result && !result.ok ? (
            <span className="text-text-error-primary">{result.message ?? "Could not save."}</span>
          ) : dirty.length ? (
            <>
              <span className="adm-dot" aria-hidden="true" />
              <b className="adm-tnum">{dirty.length}</b> {dirty.length === 1 ? "section" : "sections"} changed: {changedNames}
            </>
          ) : saved ? (
            "All changes saved"
          ) : (
            "No changes yet"
          )}
        </p>
        {dirty.length > 0 && (
          <Button variant="secondary" onClick={discard} disabled={pending}>
            Discard
          </Button>
        )}
        <Button type="submit" variant={dirty.length > 0 ? "primary" : "secondary"} disabled={pending || dirty.length === 0 || !hydrated}>
          <span key={label} className="adm-swap">
            {saved && (
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className="adm-check">
                <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" pathLength="1" />
              </svg>
            )}
            {label}
          </span>
        </Button>
      </div>
    </form>
  );
}
