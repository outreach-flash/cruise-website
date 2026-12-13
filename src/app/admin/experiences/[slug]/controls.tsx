"use client";

import Image from "next/image";
import { useId, useState, type ReactNode } from "react";
import { images } from "@/content/images";
import type { Choice, ImageAsset, PriceRule } from "@/content/types";
import { formatDate, todayISO } from "@/lib/booking/format";

/**
 * Editor controls. Each one renders its own friendly UI and mirrors the result into hidden inputs named exactly like
 * the old plain fields, so `parseExperienceForm` and its validation are unchanged. A disabled control submits nothing,
 * which is how the server knows a field is read-only for the role.
 */
const uid = (() => {
  let n = 0;
  return () => ++n;
})();
const imageKey = (img: ImageAsset) => Object.entries(images).find(([, lib]) => lib.src === img.src)?.[0] ?? "";
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

export const Err = ({ id, children }: { id?: string; children?: ReactNode }) =>
  children ? <p id={id} role="alert" className="m-0 mt-1 text-[12px] text-error">{children}</p> : null;

export function Switch({ name, defaultChecked, disabled, on, off }: { name: string; defaultChecked: boolean; disabled?: boolean; on: string; off: string }) {
  const [checked, setChecked] = useState(defaultChecked);
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={checked ? on : off}
        disabled={disabled}
        onClick={() => setChecked(!checked)}
        className="relative h-7 w-12 flex-none cursor-pointer rounded-full border-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper-deep disabled:cursor-not-allowed disabled:opacity-50"
        style={{ background: checked ? "var(--color-ink-950)" : "var(--color-mist)" }}
      >
        <span className="absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform" style={{ transform: checked ? "translateX(20px)" : "none" }} />
      </button>
      <span className="font-bold">{checked ? on : off}</span>
      <input type="hidden" name={name} value={String(checked)} disabled={disabled} />
    </div>
  );
}

export function Segmented({ name, options, defaultValue, disabled, label, onChange }: { name: string; options: { value: string; label: string }[]; defaultValue: string; disabled?: boolean; label: string; onChange?: (v: string) => void }) {
  const group = useId();
  const [value, setValue] = useState(defaultValue);
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-lg border border-mist bg-paper p-1">
      {options.map((o) => (
        <label key={o.value} className="cursor-pointer">
          <input
            type="radio"
            name={`ui-${group}`}
            value={o.value}
            checked={value === o.value}
            disabled={disabled}
            onChange={() => {
              setValue(o.value);
              onChange?.(o.value);
            }}
            className="peer sr-only"
          />
          <span className="block rounded-md px-3 py-1.5 text-[13px] font-bold text-ink-700 transition-colors peer-checked:bg-white peer-checked:text-ink-950 peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-copper-deep peer-disabled:cursor-not-allowed peer-disabled:opacity-50">
            {o.label}
          </span>
        </label>
      ))}
      <input type="hidden" name={name} value={value} disabled={disabled} />
    </div>
  );
}

export function Stepper({ name, label, defaultValue, min, max, disabled }: { name: string; label: string; defaultValue: number; min: number; max: number; disabled?: boolean }) {
  const [value, setValue] = useState(defaultValue);
  const set = (n: number) => setValue(Math.min(max, Math.max(min, Number.isFinite(n) ? n : min)));
  return (
    <div className="inline-flex items-center overflow-hidden rounded-lg border border-mist bg-white">
      <button type="button" className="adm-icon-btn rounded-none" aria-label={`Decrease ${label}`} disabled={disabled || value <= min} onClick={() => set(value - 1)}>−</button>
      <input name={name} type="number" inputMode="numeric" min={min} max={max} aria-label={label} value={value} disabled={disabled} onChange={(e) => set(e.target.valueAsNumber)} className="h-8 w-14 border-0 bg-transparent text-center font-bold outline-none" />
      <button type="button" className="adm-icon-btn rounded-none" aria-label={`Increase ${label}`} disabled={disabled || value >= max} onClick={() => set(value + 1)}>+</button>
    </div>
  );
}

/** One text row per item, Enter adds the next one. Mirrors to a newline-joined hidden input. */
export function ListEditor({ name, items, disabled, placeholder, add, mark }: { name: string; items: string[]; disabled?: boolean; placeholder: string; add: string; mark?: "check" | "cross" }) {
  const [rows, setRows] = useState(() => (items.length ? items : [""]).map((v) => ({ k: uid(), v })));
  const [focusKey, setFocusKey] = useState<number | null>(null);
  const update = (k: number, v: string) => setRows(rows.map((r) => (r.k === k ? { ...r, v } : r)));
  const insertAfter = (k: number) => {
    const n = uid();
    setFocusKey(n);
    const i = rows.findIndex((r) => r.k === k);
    setRows([...rows.slice(0, i + 1), { k: n, v: "" }, ...rows.slice(i + 1)]);
  };
  const move = (i: number, d: number) => {
    const next = [...rows];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setRows(next);
  };
  return (
    <div className="grid gap-2">
      {rows.map((r, i) => (
        <div key={r.k} className="flex items-center gap-1">
          {mark && <span aria-hidden="true" className={`grid size-6 flex-none place-items-center rounded-full text-[13px] font-bold ${mark === "check" ? "bg-[oklch(92%_0.05_155)] text-[oklch(38%_0.08_155)]" : "bg-paper text-ink-700"}`}>{mark === "check" ? "✓" : "✕"}</span>}
          <input
            value={r.v}
            disabled={disabled}
            placeholder={placeholder}
            aria-label={`${placeholder} ${i + 1}`}
            autoFocus={focusKey === r.k}
            onChange={(e) => update(r.k, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                insertAfter(r.k);
              }
            }}
            className="field-input"
          />
          <button type="button" className="adm-icon-btn" aria-label="Move up" disabled={disabled || i === 0} onClick={() => move(i, -1)}>↑</button>
          <button type="button" className="adm-icon-btn" aria-label="Move down" disabled={disabled || i === rows.length - 1} onClick={() => move(i, 1)}>↓</button>
          <button type="button" className="adm-icon-btn" aria-label="Remove" disabled={disabled} onClick={() => setRows(rows.length > 1 ? rows.filter((x) => x.k !== r.k) : [{ k: r.k, v: "" }])}>×</button>
        </div>
      ))}
      <button type="button" className="ghost-button justify-self-start" disabled={disabled} onClick={() => insertAfter(rows[rows.length - 1].k)}>+ {add}</button>
      <input type="hidden" name={name} value={rows.map((r) => r.v.trim()).filter(Boolean).join("\n")} disabled={disabled} />
    </div>
  );
}

/** Timeline rows: a short "when" and what happens. Free text, since existing entries are things like "−20 min". */
export function ScheduleEditor({ name, items, disabled }: { name: string; items: { time: string; label: string }[]; disabled?: boolean }) {
  const [rows, setRows] = useState(() => (items.length ? items : [{ time: "", label: "" }]).map((r) => ({ ...r, k: uid() })));
  const set = (k: number, patch: Partial<{ time: string; label: string }>) => setRows(rows.map((r) => (r.k === k ? { ...r, ...patch } : r)));
  return (
    <ol className="m-0 grid list-none gap-0 p-0">
      {rows.map((r, i) => (
        <li key={r.k} className="grid grid-cols-[96px_20px_1fr_auto] items-center gap-x-2 py-1">
          <input value={r.time} disabled={disabled} aria-label={`Step ${i + 1} time`} placeholder="18:30" onChange={(e) => set(r.k, { time: e.target.value })} className="field-input text-right font-bold" />
          <span aria-hidden="true" className="relative h-full justify-self-center">
            <span className="absolute top-0 bottom-0 left-1/2 w-px bg-mist" style={{ top: i === 0 ? "50%" : 0, bottom: i === rows.length - 1 ? "50%" : 0 }} />
            <span className="absolute top-1/2 left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-copper-deep" />
          </span>
          <input value={r.label} disabled={disabled} aria-label={`Step ${i + 1} description`} placeholder="Boarding" onChange={(e) => set(r.k, { label: e.target.value })} className="field-input" />
          <button type="button" className="adm-icon-btn" aria-label={`Remove step ${i + 1}`} disabled={disabled} onClick={() => setRows(rows.length > 1 ? rows.filter((x) => x.k !== r.k) : [{ k: r.k, time: "", label: "" }])}>×</button>
        </li>
      ))}
      <li className="pl-[116px]">
        <button type="button" className="ghost-button mt-1" disabled={disabled} onClick={() => setRows([...rows, { k: uid(), time: "", label: "" }])}>+ Add step</button>
      </li>
      <input type="hidden" name={name} value={rows.filter((r) => r.label.trim()).map((r) => `${r.time.trim()} — ${r.label.trim()}`).join("\n")} disabled={disabled} />
    </ol>
  );
}

/** Short values as removable chips (departure times). Free text, because slots can be ranges like 21:00–23:00. */
export function ChipInput({ name, items, disabled, placeholder, label }: { name: string; items: string[]; disabled?: boolean; placeholder: string; label: string }) {
  const [chips, setChips] = useState(items);
  const [draft, setDraft] = useState("");
  const commit = () => {
    const v = draft.trim();
    if (v && !chips.includes(v)) setChips([...chips, v]);
    setDraft("");
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <span key={c} className="adm-chip">
          {c}
          <button type="button" className="adm-icon-btn size-7" aria-label={`Remove ${c}`} disabled={disabled} onClick={() => setChips(chips.filter((x) => x !== c))}>×</button>
        </span>
      ))}
      <input
        value={draft}
        disabled={disabled}
        placeholder={placeholder}
        aria-label={label}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            commit();
          }
        }}
        className="field-input w-40"
      />
      <input type="hidden" name={name} value={chips.join("\n")} disabled={disabled} />
    </div>
  );
}

export function Money({ name, defaultValue, disabled, quote }: { name: string; defaultValue: number | string; disabled?: boolean; quote: boolean }) {
  const [value, setValue] = useState(String(defaultValue));
  return (
    <div className="adm-prefix max-w-[200px]">
      <span aria-hidden="true">₹</span>
      {/* Read-only instead of disabled in quote mode: a disabled input would drop `price` from the submit entirely. */}
      <input name={name} type="number" min={0} step="any" inputMode="decimal" aria-label="Price from, in rupees" value={quote ? "" : value} readOnly={quote} placeholder={quote ? "On request" : "0"} disabled={disabled} onChange={(e) => setValue(e.target.value)} className="field-input" />
    </div>
  );
}

export function MainPhoto({ defaultKey, defaultAlt, disabled, error }: { defaultKey: string; defaultAlt: string; disabled?: boolean; error?: string }) {
  const [key, setKey] = useState(defaultKey);
  return (
    <div className="grid gap-3">
      <div role="radiogroup" aria-label="Main photo" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries(images).map(([k, img]) => (
          <label key={k} className="cursor-pointer">
            <input type="radio" className="peer sr-only" name="ui-main-photo" checked={key === k} disabled={disabled} onChange={() => setKey(k)} />
            <span className="relative block aspect-[4/3] overflow-hidden rounded-lg border-2 border-transparent peer-checked:border-copper-deep peer-checked:ring-2 peer-checked:ring-copper-deep/30 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-copper-deep peer-disabled:opacity-60">
              <Image src={img.src} alt={img.alt} fill sizes="200px" className="object-cover" />
            </span>
            <span className="mt-1 block text-[12px] font-bold capitalize">{k}</span>
          </label>
        ))}
      </div>
      <input type="hidden" name="image.key" value={key} disabled={disabled} />
      <label className="field-label" htmlFor="f-image.alt">Describe the photo (alt text)</label>
      <input id="f-image.alt" name="image.alt" defaultValue={defaultAlt} disabled={disabled} className="field-input" />
      <Err>{error}</Err>
    </div>
  );
}

export function GalleryPicker({ gallery, disabled, error }: { gallery: ImageAsset[]; disabled?: boolean; error?: string }) {
  const [sel, setSel] = useState(() => gallery.map((g) => ({ key: imageKey(g), alt: g.alt })));
  const toggle = (key: string) => setSel(sel.some((s) => s.key === key) ? sel.filter((s) => s.key !== key) : [...sel, { key, alt: images[key as keyof typeof images].alt }]);
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries(images).map(([k, img]) => {
          const n = sel.findIndex((s) => s.key === k) + 1;
          return (
            <button key={k} type="button" aria-pressed={n > 0} disabled={disabled} onClick={() => toggle(k)} className="relative cursor-pointer rounded-lg border-0 bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper-deep disabled:opacity-60">
              <span className={`relative block aspect-[4/3] overflow-hidden rounded-lg border-2 ${n ? "border-copper-deep" : "border-transparent opacity-70"}`}>
                <Image src={img.src} alt="" fill sizes="200px" className="object-cover" />
              </span>
              <span className="mt-1 block text-[12px] font-bold capitalize">{k}</span>
              {n > 0 && <span className="absolute top-2 left-2 grid size-6 place-items-center rounded-full bg-copper-deep text-[12px] font-bold text-white">{n}</span>}
            </button>
          );
        })}
      </div>
      <p className="m-0 text-[13px] text-ink-700">Click photos to add or remove them. The numbers show the order on the page.</p>
      {sel.map((s, i) => (
        <div key={s.key} className="grid items-center gap-2 sm:grid-cols-[120px_1fr]">
          <span className="text-[13px] font-bold capitalize">{i + 1}. {s.key}</span>
          <input aria-label={`Alt text for ${s.key}`} value={s.alt} disabled={disabled} onChange={(e) => setSel(sel.map((x) => (x.key === s.key ? { ...x, alt: e.target.value } : x)))} className="field-input" />
        </div>
      ))}
      <input type="hidden" name="gallery" value={sel.map((s) => `${s.key} | ${s.alt.trim()}`).join("\n")} disabled={disabled} />
      <Err>{error}</Err>
    </div>
  );
}

const UNITS = [
  { value: "", label: "Included" },
  { value: "per_guest", label: "Per guest" },
  { value: "per_booking", label: "Per booking" },
];

/** Durations, package tiers and extras as one card per choice. Ids are generated from the label for new ones. */
export function ChoiceCards({ group, rows: initial, disabled, noun, error }: { group: string; rows: Choice[]; disabled?: boolean; noun: string; error?: string }) {
  const [rows, setRows] = useState(() => initial.map((r) => ({ ...r, k: uid(), keep: r.id })));
  const set = (k: number, patch: Partial<Choice>) => setRows(rows.map((r) => (r.k === k ? { ...r, ...patch } : r)));
  const taken = new Set<string>();
  const ids = rows.map((r) => {
    const base = r.keep || slugify(r.label);
    if (!base) return "";
    let id = base;
    for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
    taken.add(id);
    return id;
  });
  return (
    <div className="grid gap-3">
      <Err>{error}</Err>
      {rows.map((r, i) => (
        <div key={r.k} className="grid gap-3 rounded-lg border border-mist bg-paper p-4 sm:grid-cols-[1fr_auto]">
          <div className="grid gap-2">
            <input name={`${group}.label`} aria-label={`${noun} ${i + 1} name`} placeholder={`${noun} name`} value={r.label} disabled={disabled} onChange={(e) => set(r.k, { label: e.target.value })} className="field-input font-bold" />
            <input name={`${group}.description`} aria-label={`${noun} ${i + 1} description`} placeholder="Short description (optional)" value={r.description ?? ""} disabled={disabled} onChange={(e) => set(r.k, { description: e.target.value })} className="field-input" />
          </div>
          <div className="grid content-start justify-items-start gap-2 sm:justify-items-end">
            <div className="adm-prefix w-[140px]">
              <span aria-hidden="true">₹</span>
              <input name={`${group}.price`} type="number" min={0} step="any" inputMode="decimal" aria-label={`${noun} ${i + 1} price`} placeholder="0" value={r.price ?? ""} disabled={disabled} onChange={(e) => set(r.k, { price: e.target.value === "" ? undefined : Number(e.target.value) })} className="field-input" />
            </div>
            <Segmented name={`${group}.unit`} label={`${noun} ${i + 1} price unit`} options={UNITS} defaultValue={r.unit ?? ""} disabled={disabled} />
          </div>
          <input type="hidden" name={`${group}.id`} value={ids[i]} disabled={disabled} />
          <button type="button" className="ghost-button justify-self-start sm:col-span-2" disabled={disabled} onClick={() => setRows(rows.filter((x) => x.k !== r.k))}>Remove {noun.toLowerCase()}</button>
        </div>
      ))}
      <button type="button" className="ghost-button justify-self-start" disabled={disabled} onClick={() => setRows([...rows, { id: "", label: "", k: uid(), keep: "" }])}>+ Add {noun.toLowerCase()}</button>
    </div>
  );
}

const RULE_KINDS = [
  { value: "percent", label: "Change by %" },
  { value: "set", label: "Flat price" },
];

/** Special-date prices: each row is a date range plus a flat base price or a percentage change. */
export function PriceRuleRows({ rows: initial, disabled, error, quote }: { rows: PriceRule[]; disabled?: boolean; error?: string; quote: boolean }) {
  const [rows, setRows] = useState(() => initial.map((r) => ({ ...r, k: uid(), keep: r.id, value: String(r.value) })));
  const set = (k: number, patch: Partial<(typeof rows)[number]>) => setRows(rows.map((r) => (r.k === k ? { ...r, ...patch } : r)));
  const taken = new Set<string>();
  const ids = rows.map((r) => {
    const base = r.keep || slugify(r.label);
    if (!base) return "";
    let id = base;
    for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
    taken.add(id);
    return id;
  });
  return (
    <div className="grid gap-3">
      <input type="hidden" name="priceRules.present" value="1" disabled={disabled} />
      <Err>{error}</Err>
      {quote && <p className="m-0 text-ink-700">This experience is priced on request, so these rules are ignored.</p>}
      {rows.map((r, i) => (
        <div key={r.k} className="grid gap-3 rounded-lg border border-mist bg-paper p-4 sm:grid-cols-2">
          <input name="priceRules.label" aria-label={`Rule ${i + 1} name`} placeholder="Name, for example New Year's Eve" value={r.label} disabled={disabled} onChange={(e) => set(r.k, { label: e.target.value })} className="field-input font-bold sm:col-span-2" />
          <label className="grid gap-1 text-[13px] font-bold text-ink-700">
            From
            <input name="priceRules.from" type="date" value={r.from} disabled={disabled} onChange={(e) => set(r.k, { from: e.target.value })} className="field-input" />
          </label>
          <label className="grid gap-1 text-[13px] font-bold text-ink-700">
            To (included)
            <input name="priceRules.to" type="date" value={r.to} min={r.from || undefined} disabled={disabled} onChange={(e) => set(r.k, { to: e.target.value })} className="field-input" />
          </label>
          <Segmented name="priceRules.kind" label={`Rule ${i + 1} type`} options={RULE_KINDS} defaultValue={r.kind} disabled={disabled} onChange={(v) => set(r.k, { kind: v as PriceRule["kind"] })} />
          <div className={r.kind === "set" ? "adm-prefix w-[160px]" : "adm-suffix w-[160px]"}>
            {r.kind === "set" && <span aria-hidden="true">₹</span>}
            <input name="priceRules.value" type="number" step="any" inputMode="decimal" aria-label={`Rule ${i + 1} ${r.kind === "set" ? "base price" : "percent change"}`} placeholder={r.kind === "set" ? "0" : "30"} value={r.value} disabled={disabled} onChange={(e) => set(r.k, { value: e.target.value })} className="field-input" />
            {r.kind === "percent" && <span aria-hidden="true">%</span>}
          </div>
          <input type="hidden" name="priceRules.id" value={ids[i]} disabled={disabled} />
          <button type="button" className="ghost-button justify-self-start sm:col-span-2" disabled={disabled} onClick={() => setRows(rows.filter((x) => x.k !== r.k))}>Remove rule</button>
        </div>
      ))}
      <button type="button" className="ghost-button justify-self-start" disabled={disabled} onClick={() => setRows([...rows, { id: "", label: "", from: "", to: "", kind: "percent", value: "", k: uid(), keep: "" }])}>+ Add special price</button>
    </div>
  );
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number) => String(n).padStart(2, "0");

/** Booking window (two date inputs) plus a month calendar where clicking a day blocks or unblocks it. */
export function AvailabilityCalendar({ opens, closes, blocked, disabledWindow, disabledBlocked, errors }: { opens: string; closes: string; blocked: string[]; disabledWindow?: boolean; disabledBlocked?: boolean; errors: { opens?: string; closes?: string; blocked?: string } }) {
  const [from, setFrom] = useState(opens);
  const [to, setTo] = useState(closes);
  const [dates, setDates] = useState(() => new Set(blocked));
  const [cursor, setCursor] = useState(() => {
    const seed = blocked[0] || opens || todayISO();
    return { y: Number(seed.slice(0, 4)), m: Number(seed.slice(5, 7)) - 1 };
  });
  const today = todayISO();
  const lead = (new Date(Date.UTC(cursor.y, cursor.m, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(cursor.y, cursor.m + 1, 0)).getUTCDate();
  const nav = (d: number) => {
    const t = new Date(Date.UTC(cursor.y, cursor.m + d, 1));
    setCursor({ y: t.getUTCFullYear(), m: t.getUTCMonth() });
  };
  const toggle = (iso: string) => {
    const next = new Set(dates);
    if (!next.delete(iso)) next.add(iso);
    setDates(next);
  };
  const sorted = [...dates].sort();
  return (
    <div className="grid gap-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="field-label" htmlFor="f-bookingOpensOn">Booking opens on</label>
          <input id="f-bookingOpensOn" name="bookingOpensOn" type="date" value={from} disabled={disabledWindow} onChange={(e) => setFrom(e.target.value)} aria-invalid={errors.opens ? true : undefined} className="field-input mt-1.5" />
          <Err>{errors.opens}</Err>
        </div>
        <div>
          <label className="field-label" htmlFor="f-bookingClosesOn">Booking closes after</label>
          <input id="f-bookingClosesOn" name="bookingClosesOn" type="date" min={from || undefined} value={to} disabled={disabledWindow} onChange={(e) => setTo(e.target.value)} aria-invalid={errors.closes ? true : undefined} className="field-input mt-1.5" />
          <Err>{errors.closes}</Err>
        </div>
      </div>
      <p className="m-0 -mt-2 text-[13px] text-ink-700">Leave both empty to take bookings with no start or end date.</p>

      <div className="max-w-[360px]">
        <div className="mb-2 flex items-center justify-between">
          <button type="button" className="adm-icon-btn" aria-label="Previous month" onClick={() => nav(-1)}>‹</button>
          <strong aria-live="polite">{MONTHS[cursor.m]} {cursor.y}</strong>
          <button type="button" className="adm-icon-btn" aria-label="Next month" onClick={() => nav(1)}>›</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[12px] text-ink-700">
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => <span key={d}>{d}</span>)}
          {Array.from({ length: lead }, (_, i) => <span key={`s${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const iso = `${cursor.y}-${pad(cursor.m + 1)}-${pad(i + 1)}`;
            const inWindow = (!from || iso >= from) && (!to || iso <= to);
            return (
              <button key={iso} type="button" className="adm-day" aria-pressed={dates.has(iso)} aria-label={`${i + 1} ${MONTHS[cursor.m]} ${cursor.y}${dates.has(iso) ? ", blocked" : ""}`} data-window={inWindow && !!(from || to)} data-past={iso < today} data-today={iso === today} disabled={disabledBlocked} onClick={() => toggle(iso)}>
                {i + 1}
              </button>
            );
          })}
        </div>
        <p className="m-0 mt-2 text-[13px] text-ink-700">Click a day to block it. Blocked days are filled; the shaded days are inside the booking window.</p>
      </div>

      <div>
        <p className="m-0 mb-2 font-bold">{sorted.length ? `${sorted.length} blocked ${sorted.length === 1 ? "date" : "dates"}` : "No blocked dates"}</p>
        <div className="flex flex-wrap gap-2">
          {sorted.map((d) => (
            <span key={d} className="adm-chip">
              {formatDate(d)}
              <button type="button" className="adm-icon-btn size-7" aria-label={`Unblock ${formatDate(d)}`} disabled={disabledBlocked} onClick={() => toggle(d)}>×</button>
            </span>
          ))}
        </div>
        <Err>{errors.blocked}</Err>
      </div>
      <input type="hidden" name="blockedDates" value={sorted.join("\n")} disabled={disabledBlocked} />
    </div>
  );
}
