"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { ExperienceCard } from "@/components/experience/ExperienceCard";
import { images } from "@/content/images";
import type { ProductRecord, ImageAsset } from "@/content/types";
import { formatFromPrice } from "@/lib/booking/format";
import { useHydrated } from "@/lib/useHydrated";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Textarea } from "@/components/base/textarea/textarea";
import { toast } from "@/components/base/toast/toast";
import type { UpdateState } from "../../actions";
import { AvailabilityCalendar, ChipInput, ChoiceCards, Err, GalleryPicker, ListEditor, MainPhoto, Money, PriceRuleRows, ScheduleEditor, Segmented, Stepper } from "./controls";

type Props = {
  record: ProductRecord;
  editable: string[];
  action: (prev: UpdateState, form: FormData) => Promise<UpdateState>;
  undo: (previous: Record<string, unknown>) => Promise<UpdateState>;
};

const imageKey = (img: ImageAsset) => Object.entries(images).find(([, lib]) => lib.src === img.src)?.[0] ?? "";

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

type Draft = { title: string; tripType: string; location: string; duration: string; description: string; from: string; unit: string; imageKey: string; alt: string };
const readDraft = (form: HTMLFormElement): Draft => {
  const v = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | null)?.value ?? "";
  return { title: v("title"), tripType: v("tripType"), location: v("location"), duration: v("duration"), description: v("description"), from: v("price.from"), unit: v("price.unit"), imageKey: v("image.key"), alt: v("image.alt") };
};
const sameDraft = (a: Draft, b: Draft) => (Object.keys(a) as (keyof Draft)[]).every((k) => a[k] === b[k]);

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

const Sub = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="grid content-start gap-2">
    <h3 className="m-0 text-body-medium text-text-primary">{title}</h3>
    {children}
  </div>
);

const GROUPS = [["Decide", DECIDE], ["Content", CONTENT]] as const;

const errorSections = (errors?: Record<string, string>) =>
  new Set<string>(Object.keys(errors ?? {}).map((k) => KEY_SECTION[k.split(".")[0]]).filter(Boolean));

/** The guest-facing card, drawn from what is in the form right now. Inert: it is a picture, not a link. */
function GuestPreview({ draft, record }: { draft: Draft; record: ProductRecord }) {
  const lib = (images as Record<string, ImageAsset>)[draft.imageKey];
  const image = lib ? { ...lib, alt: draft.alt || lib.alt } : record.image;
  const from = draft.from === "" || Number.isNaN(Number(draft.from)) ? null : Number(draft.from);
  const unit = (draft.unit || record.price.unit) as ProductRecord["price"]["unit"];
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

export function ProductForm({ record, editable, action, undo }: Props) {
  const [result, setResult] = useState<UpdateState>();
  const [pending, startSave] = useTransition();
  const [epoch, setEpoch] = useState(0);
  const [epochs, setEpochs] = useState<Record<string, number>>({});
  const [dirty, setDirty] = useState<string[]>([]);
  const [active, setActive] = useState<string>(DECIDE[0][0]);
  const [draft, setDraft] = useState<Draft>(() => ({
    title: record.title, tripType: record.tripType, location: record.location, duration: record.duration, description: record.description,
    from: record.price.from === null ? "" : String(record.price.from), unit: record.price.unit, imageKey: imageKey(record.image), alt: record.image.alt,
  }));
  const formRef = useRef<HTMLFormElement>(null);
  const baseline = useRef(new Map<string, string>());
  // Save is a client handler (no progressive enhancement), so it cannot run until hydration finishes.
  const hydrated = useHydrated();
  // A saved or discarded form remounts its body: the controls keep their own state, so a fresh key is the reset.
  const bodyKey = `${record.updatedAt}:${epoch}`;
  const errSecs = useMemo(() => errorSections(result?.errors), [result]);
  const can = (field: string) => editable.includes(field);
  const err = (name: string) => result?.errors?.[name];
  const { options } = record;
  const [unit, setUnit] = useState<string>(record.price.unit);

  // Controls for fields the user may not update are disabled, so the browser never submits them.
  // BoardUI fields render a plain named <input>/<textarea>, so the dirty tracker and FormData see them unchanged.
  const field = (name: string, label: string, value: string | number, editable: boolean, o: { hint?: string; rows?: number } = {}) => {
    const shared = { name, label, defaultValue: String(value), isDisabled: !editable, isInvalid: !!err(name), hint: err(name) ?? o.hint };
    return o.rows ? <Textarea {...shared} rows={o.rows} /> : <Input {...shared} />;
  };
  const text = (name: keyof ProductRecord & string, label: string, hint?: string) => field(name, label, String(record[name]), can(name), { hint });
  const area = (name: keyof ProductRecord & string, label: string, rows: number, hint?: string) => field(name, label, String(record[name]), can(name), { hint, rows });
  const sub = (f: string, name: string, label: string, value: string | number, extra: { hint?: string; area?: number } = {}) =>
    field(name, label, value, can(f), { hint: extra.hint, rows: extra.area });
  const photoErr = err("image") ?? err("image.alt");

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
      const next = readDraft(form);
      setDraft((prev) => (sameDraft(prev, next) ? prev : next));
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
      <Section id="operator" title="Operator" hint="Who runs this product. Only staff see this; guests never do." locked={!can("company")}>
        <div className="grid gap-5 sm:grid-cols-2">
          {text("company", "Company")}
          <Sub title="Run by">
            <Segmented
              name="own"
              label="Run by"
              defaultValue={String(record.own)}
              disabled={!can("own")}
              options={[{ value: "true", label: "Own" }, { value: "false", label: "Partner" }]}
            />
            <Err>{err("own")}</Err>
          </Sub>
        </div>
      </Section>

      <Section id="pricing" title="Pricing" hint="How guests are charged." locked={!can("price")}>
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
        <p className="m-0 text-caption-1-medium text-text-secondary">
          {unit === "quote" ? "Guests send a request and you reply with a price." : "Guests see the total and book straight away."}
        </p>
        {/* Booking mode follows the pricing model: quote exactly when the price is a quote. */}
        <input type="hidden" name="bookingMode" value={unit === "quote" ? "quote" : "instant"} disabled={!can("bookingMode")} />
        <Err>{err("bookingMode")}</Err>
      </Section>

      <Section id="special" title="Special prices" hint="A different base price on certain dates, such as New Year's Eve. The first matching rule wins; packages and extras keep their prices." locked={!can("priceRules")}>
        <PriceRuleRows rows={record.priceRules} disabled={!can("priceRules")} error={err("priceRules") ?? err("priceRules.from") ?? err("priceRules.to") ?? err("priceRules.value") ?? err("priceRules.label")} quote={unit === "quote"} />
      </Section>

      <Section id="availability" title="Availability" hint="When guests can book. Visibility is the Live switch at the top of the page." locked={!can("bookingOpensOn")}>
        <AvailabilityCalendar
          opens={record.bookingOpensOn ?? ""}
          closes={record.bookingClosesOn ?? ""}
          blocked={record.blockedDates}
          disabledWindow={!can("bookingOpensOn")}
          disabledBlocked={!can("blockedDates")}
          errors={{ opens: err("bookingOpensOn"), closes: err("bookingClosesOn"), blocked: err("blockedDates") }}
        />
      </Section>

      <Section id="options" title="Booking options" hint="What guests choose when they book." locked={!can("options")}>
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
            <span className="text-body-regular text-text-secondary">From</span>
            <Stepper name="options.guests.min" label="Minimum guests" defaultValue={options.guests.min} min={1} max={500} disabled={!can("options")} />
            <span className="text-body-regular text-text-secondary">to</span>
            <Stepper name="options.guests.max" label="Maximum guests" defaultValue={options.guests.max} min={1} max={500} disabled={!can("options")} />
            <span className="text-body-regular text-text-secondary">guests</span>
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

      <Section id="basics" title="Basics" hint="Names and short facts shown on cards and at the top of the page.">
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="grid gap-5 sm:grid-cols-2">
          {text("title", "Title")}
          {text("tripType", "Trip type", "The small label above the title, like Private Yachts.")}
          {text("duration", "Duration", "For example 3 hours.")}
          {text("location", "Location")}
          {text("highlight", "Highlight", "The one thing that sells it.")}
        </div>
        <aside className="xl:sticky xl:top-4">
          <p className="m-0 mb-2 text-caption-1-semibold text-text-secondary">How guests see it</p>
          <GuestPreview draft={draft} record={record} />
        </aside>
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
