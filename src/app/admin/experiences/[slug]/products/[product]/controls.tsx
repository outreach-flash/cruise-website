"use client";

import Image from "next/image";
import { createContext, useContext, useState, type ReactNode } from "react";
import { parseDate, type CalendarDate } from "@internationalized/date";
import { RiAddLine, RiArrowDownLine, RiArrowUpLine, RiCloseLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { DatePicker } from "@/components/base/date-picker/date-picker";
import { DateCalendar } from "@/components/base/date-picker/date-calendar";
import { FileUpload } from "@/components/base/file-upload/file-upload";
import { Input } from "@/components/base/input/input";
import { NumberField } from "@/components/base/number-field/number-field";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Switch as BoardSwitch } from "@/components/base/switch/switch";
import { Tag, TagGroup } from "@/components/base/tag-group/tag-group";
import { images } from "@/content/images";
import type { Choice, ImageAsset, PriceRule } from "@/content/types";
import { formatDate } from "@/lib/booking/format";
import { slugify } from "@/lib/admin/slug";
import { cx } from "@/utils/cx";
import { imageFromKey, imageKeyOf, isMediaSrc, type MediaImage } from "@/lib/media";

/**
 * Editor controls. Each one renders its own friendly UI and mirrors the result into hidden inputs named exactly like
 * the old plain fields, so `parseProductForm` and its validation are unchanged. A disabled control submits nothing,
 * which is how the server knows a field is read-only for the role.
 */
const uid = (() => {
  let n = 0;
  return () => ++n;
})();

export const Err = ({ id, children }: { id?: string; children?: ReactNode }) =>
  children ? <p id={id} role="alert" className="m-0 mt-1 text-caption-1-medium text-text-error-primary">{children}</p> : null;

export function Switch({ name, defaultChecked, disabled, on, off }: { name: string; defaultChecked: boolean; disabled?: boolean; on: string; off: string }) {
  const [checked, setChecked] = useState(defaultChecked);
  return (
    <>
      <BoardSwitch isSelected={checked} onChange={setChecked} isDisabled={disabled}>{checked ? on : off}</BoardSwitch>
      <input type="hidden" name={name} value={String(checked)} disabled={disabled} />
    </>
  );
}

export function Segmented({ name, options, defaultValue, disabled, label, onChange }: { name: string; options: { value: string; label: string }[]; defaultValue: string; disabled?: boolean; label: string; onChange?: (v: string) => void }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <>
      <SegmentedControl
        aria-label={label}
        isDisabled={disabled}
        selectedKeys={value ? [value] : []}
        onSelectionChange={(keys) => {
          const v = String([...keys][0] ?? "");
          if (!v) return;
          setValue(v);
          onChange?.(v);
        }}
        className="max-w-full flex-wrap"
      >
        {options.map((o) => <SegmentedControlItem key={o.value} id={o.value}>{o.label}</SegmentedControlItem>)}
      </SegmentedControl>
      <input type="hidden" name={name} value={value} disabled={disabled} />
    </>
  );
}

export function Stepper({ name, label, defaultValue, min, max, disabled }: { name: string; label: string; defaultValue: number; min: number; max: number; disabled?: boolean }) {
  return <NumberField name={name} aria-label={label} defaultValue={defaultValue} minValue={min} maxValue={max} step={1} isDisabled={disabled} className="w-36" />;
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
          {mark && <span aria-hidden="true" className={`grid size-6 flex-none place-items-center rounded-full text-caption-1-semibold ${mark === "check" ? "bg-status-lime-background text-status-lime-text" : "bg-background-tertiary-default text-text-secondary"}`}>{mark === "check" ? "✓" : "✕"}</span>}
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
          <Button variant="ghost" size="small" iconOnly leadingIcon={RiArrowUpLine} aria-label="Move up" disabled={disabled || i === 0} onClick={() => move(i, -1)} />
          <Button variant="ghost" size="small" iconOnly leadingIcon={RiArrowDownLine} aria-label="Move down" disabled={disabled || i === rows.length - 1} onClick={() => move(i, 1)} />
          <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label="Remove" disabled={disabled} onClick={() => setRows(rows.length > 1 ? rows.filter((x) => x.k !== r.k) : [{ k: r.k, v: "" }])} />
        </div>
      ))}
      <Button variant="secondary" size="small" leadingIcon={RiAddLine} className="justify-self-start" disabled={disabled} onClick={() => insertAfter(rows[rows.length - 1].k)}>{add}</Button>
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
            <span className="absolute top-0 bottom-0 left-1/2 w-px bg-separator-border" style={{ top: i === 0 ? "50%" : 0, bottom: i === rows.length - 1 ? "50%" : 0 }} />
            <span className="absolute top-1/2 left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent-500" />
          </span>
          <input value={r.label} disabled={disabled} aria-label={`Step ${i + 1} description`} placeholder="Boarding" onChange={(e) => set(r.k, { label: e.target.value })} className="field-input" />
          <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label={`Remove step ${i + 1}`} disabled={disabled} onClick={() => setRows(rows.length > 1 ? rows.filter((x) => x.k !== r.k) : [{ k: r.k, time: "", label: "" }])} />
        </li>
      ))}
      <li className="pl-[116px]">
        <Button variant="secondary" size="small" leadingIcon={RiAddLine} className="mt-1" disabled={disabled} onClick={() => setRows([...rows, { k: uid(), time: "", label: "" }])}>Add step</Button>
      </li>
      <input type="hidden" name={name} value={rows.filter((r) => r.label.trim()).map((r) => `${r.time.trim()} — ${r.label.trim()}`).join("\n")} disabled={disabled} />
    </ol>
  );
}

/** Short values as removable tags (departure times). Free text, because slots can be ranges like 21:00–23:00. */
export function ChipInput({ name, items, disabled, placeholder, label }: { name: string; items: string[]; disabled?: boolean; placeholder: string; label: string }) {
  const [chips, setChips] = useState(items);
  const [draft, setDraft] = useState("");
  const commit = () => {
    const v = draft.trim();
    if (v && !chips.includes(v)) setChips([...chips, v]);
    setDraft("");
  };
  return (
    <div className="grid gap-3">
      <TagGroup
        aria-label="Departure times"
        emptyState="No times yet"
        onRemove={disabled ? undefined : (keys) => setChips(chips.filter((c) => !keys.has(c)))}
      >
        {chips.map((c) => <Tag key={c} id={c} textValue={c}>{c}</Tag>)}
      </TagGroup>
      <Input
        aria-label={label}
        placeholder={placeholder}
        value={draft}
        onChange={setDraft}
        onBlur={commit}
        isDisabled={disabled}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            commit();
          }
        }}
        className="max-w-60"
      />
      <input type="hidden" name={name} value={chips.join("\n")} disabled={disabled} />
    </div>
  );
}

export function Money({ name, defaultValue, disabled, quote }: { name: string; defaultValue: number | string; disabled?: boolean; quote: boolean }) {
  const [value, setValue] = useState(defaultValue === "" ? NaN : Number(defaultValue));
  return (
    <>
      {/* Read-only instead of disabled in quote mode: a disabled field would drop `price` from the submit entirely. */}
      <NumberField
        aria-label="Price from, in rupees"
        value={quote ? NaN : value}
        onChange={setValue}
        isReadOnly={quote}
        isDisabled={disabled}
        minValue={0}
        hideSteppers
        placeholder={quote ? "On request" : "0"}
        formatOptions={{ style: "currency", currency: "INR", maximumFractionDigits: 2 }}
        className="max-w-[220px]"
      />
      <input type="hidden" name={name} value={quote || Number.isNaN(value) ? "" : String(value)} disabled={disabled} />
    </>
  );
}

type MediaLibrary = { media: MediaImage[]; uploads: boolean; mainImage?: ImageAsset; add: (m: MediaImage) => void };
const MediaContext = createContext<MediaLibrary | null>(null);

/**
 * Gives `MainPhoto` and `GalleryPicker` the uploaded photos and the upload control. `uploads` is whether the R2
 * binding exists (`mediaUploadsEnabled()`). `mainImage` is the saved main photo: `MainPhoto` falls back to it when its
 * `defaultKey` is empty, which is what a library-only key lookup gives for an uploaded photo. Without a provider the
 * pickers show the built-in library only, as before.
 */
export function MediaProvider({ media, uploads, mainImage, children }: { media: MediaImage[]; uploads: boolean; mainImage?: ImageAsset; children: ReactNode }) {
  const [list, setList] = useState(media);
  const add = (m: MediaImage) => setList((l) => [m, ...l.filter((x) => x.key !== m.key)]);
  return <MediaContext value={{ media: list, uploads, mainImage, add }}>{children}</MediaContext>;
}

/** Uploaded photos the pickers offer (empty without a provider), for checks that must accept them. */
export const useMediaImages = (): MediaImage[] => useContext(MediaContext)?.media ?? [];

type PhotoChoice = { key: string; img: ImageAsset; label: string };

/** Library photos, then uploads, then any selected key neither list has (kept so a save never drops it). */
function usePhotoChoices(selected: string[]): PhotoChoice[] {
  const lib = useContext(MediaContext);
  const out: PhotoChoice[] = [
    ...Object.entries(images).map(([key, img]) => ({ key, img, label: key })),
    ...(lib?.media ?? []).map((m) => ({ key: m.key, img: m, label: "Uploaded" })),
  ];
  for (const key of selected) {
    const img = !out.some((c) => c.key === key) && imageFromKey(key);
    if (img) out.push({ key, img, label: "Uploaded" });
  }
  return out;
}

/** Browser side of an upload: at most 2000px on the long edge, re-encoded as WebP (Safari may fall back to PNG). */
async function toWebp(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("This photo could not be read."))), "image/webp", 0.85));
}

function PhotoUpload({ onUploaded }: { onUploaded: (m: MediaImage) => void }) {
  const lib = useContext(MediaContext);
  const [status, setStatus] = useState<{ text: string; error?: boolean }>();
  if (!lib) return null;
  if (!lib.uploads) return <p className="m-0 text-caption-1-medium text-text-secondary">Photo uploads turn on once storage is set up.</p>;
  const upload = async (file: File) => {
    setStatus({ text: "Saving the photo…" });
    try {
      const body = new FormData();
      body.set("file", await toWebp(file), "photo.webp");
      const res = await fetch("/api/media", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as MediaImage & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "The upload failed. Try again.");
      lib.add(data);
      onUploaded(data);
      setStatus(undefined);
    } catch (e) {
      setStatus({ text: e instanceof Error ? e.message : "The upload failed. Try again.", error: true });
    }
  };
  return (
    <div className="grid gap-1">
      <FileUpload allowedExtensions={["jpg", "jpeg", "png", "webp"]} maxBytes={30 * 1024 * 1024} onUploadComplete={upload} />
      {status && <p role="status" className={cx("m-0 text-caption-1-medium", status.error ? "text-text-error-primary" : "text-text-secondary")}>{status.text}</p>}
    </div>
  );
}

export function MainPhoto({ defaultKey, defaultAlt, disabled, error }: { defaultKey: string; defaultAlt: string; disabled?: boolean; error?: string }) {
  const fallback = useContext(MediaContext)?.mainImage;
  const [key, setKey] = useState(() => defaultKey || (fallback ? imageKeyOf(fallback) : ""));
  const choices = usePhotoChoices([key]);
  return (
    <div className="grid gap-3">
      <div role="radiogroup" aria-label="Main photo" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {choices.map(({ key: k, img, label }) => (
          <label key={k} className="cursor-pointer">
            <input type="radio" className="peer sr-only" name="ui-main-photo" checked={key === k} disabled={disabled} onChange={() => setKey(k)} />
            <span className="relative block aspect-[4/3] overflow-hidden rounded-lg border-2 border-transparent peer-checked:border-accent-500 peer-checked:ring-2 peer-checked:ring-copper-deep/30 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-copper-deep peer-disabled:opacity-60">
              <Image src={img.src} alt={img.alt} fill sizes="200px" unoptimized={isMediaSrc(img.src)} className="object-cover" />
            </span>
            <span className="mt-1 block text-caption-1-semibold capitalize">{label}</span>
          </label>
        ))}
      </div>
      {!disabled && <PhotoUpload onUploaded={(m) => setKey(m.key)} />}
      <input type="hidden" name="image.key" value={key} disabled={disabled} />
      <label className="field-label" htmlFor="f-image.alt">Describe the photo (alt text)</label>
      <input id="f-image.alt" name="image.alt" defaultValue={defaultAlt} disabled={disabled} className="field-input" />
      <Err>{error}</Err>
    </div>
  );
}

export function GalleryPicker({ gallery, disabled, error }: { gallery: ImageAsset[]; disabled?: boolean; error?: string }) {
  const [sel, setSel] = useState(() => gallery.map((g) => ({ key: imageKeyOf(g), alt: g.alt })));
  const choices = usePhotoChoices(sel.map((s) => s.key));
  const label = (key: string) => choices.find((c) => c.key === key)?.label ?? key;
  const toggle = (key: string) => setSel(sel.some((s) => s.key === key) ? sel.filter((s) => s.key !== key) : [...sel, { key, alt: choices.find((c) => c.key === key)?.img.alt ?? "" }]);
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {choices.map(({ key: k, img, label: name }) => {
          const n = sel.findIndex((s) => s.key === k) + 1;
          return (
            <button key={k} type="button" aria-pressed={n > 0} disabled={disabled} onClick={() => toggle(k)} className="relative cursor-pointer rounded-lg border-0 bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper-deep disabled:opacity-60">
              <span className={`relative block aspect-[4/3] overflow-hidden rounded-lg border-2 ${n ? "border-accent-500" : "border-transparent opacity-70"}`}>
                <Image src={img.src} alt="" fill sizes="200px" unoptimized={isMediaSrc(img.src)} className="object-cover" />
              </span>
              <span className="mt-1 block text-caption-1-semibold capitalize">{name}</span>
              {n > 0 && <span className="absolute top-2 left-2 grid size-6 place-items-center rounded-full bg-accent-500 text-caption-1-semibold text-white">{n}</span>}
            </button>
          );
        })}
      </div>
      {!disabled && <PhotoUpload onUploaded={(m) => setSel((cur) => (cur.some((s) => s.key === m.key) ? cur : [...cur, { key: m.key, alt: m.alt }]))} />}
      <p className="m-0 text-caption-1-medium text-text-secondary">Click photos to add or remove them. The numbers show the order on the page.</p>
      {sel.map((s, i) => (
        <div key={s.key} className="grid items-center gap-2 sm:grid-cols-[120px_1fr]">
          <span className="text-caption-1-semibold capitalize">{i + 1}. {label(s.key)}</span>
          <input aria-label={`Alt text for photo ${i + 1}`} value={s.alt} disabled={disabled} onChange={(e) => setSel(sel.map((x) => (x.key === s.key ? { ...x, alt: e.target.value } : x)))} className="field-input" />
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
        <div key={r.k} className="grid gap-3 rounded-xl border border-border-button-default bg-background-secondary-default p-3 sm:grid-cols-[1fr_auto]">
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
          <Button variant="secondary" size="small" className="justify-self-start sm:col-span-2" disabled={disabled} onClick={() => setRows(rows.filter((x) => x.k !== r.k))}>Remove {noun.toLowerCase()}</Button>
        </div>
      ))}
      <Button variant="secondary" size="small" leadingIcon={RiAddLine} className="justify-self-start" disabled={disabled} onClick={() => setRows([...rows, { id: "", label: "", k: uid(), keep: "" }])}>Add {noun.toLowerCase()}</Button>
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
      {quote && <p className="m-0 text-body-regular text-text-secondary">This experience is priced on request, so these rules are ignored.</p>}
      {rows.map((r, i) => (
        <div key={r.k} className="grid gap-3 rounded-xl border border-border-button-default bg-background-secondary-default p-3 sm:grid-cols-2">
          <input name="priceRules.label" aria-label={`Rule ${i + 1} name`} placeholder="Name, for example New Year's Eve" value={r.label} disabled={disabled} onChange={(e) => set(r.k, { label: e.target.value })} className="field-input font-bold sm:col-span-2" />
          <label className="grid gap-1 text-caption-1-semibold text-text-secondary">
            From
            <input name="priceRules.from" type="date" value={r.from} disabled={disabled} onChange={(e) => set(r.k, { from: e.target.value })} className="field-input" />
          </label>
          <label className="grid gap-1 text-caption-1-semibold text-text-secondary">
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
          <Button variant="secondary" size="small" className="justify-self-start sm:col-span-2" disabled={disabled} onClick={() => setRows(rows.filter((x) => x.k !== r.k))}>Remove rule</Button>
        </div>
      ))}
      <Button variant="secondary" size="small" leadingIcon={RiAddLine} className="justify-self-start" disabled={disabled} onClick={() => setRows([...rows, { id: "", label: "", from: "", to: "", kind: "percent", value: "", k: uid(), keep: "" }])}>Add special price</Button>
    </div>
  );
}

const toDate = (iso: string) => {
  try {
    return iso ? parseDate(iso) : null;
  } catch {
    return null;
  }
};

/** Booking window (two date pickers) plus a month calendar where picking a day blocks it; blocked days are struck through. */
export function AvailabilityCalendar({ opens, closes, blocked, disabledWindow, disabledBlocked, errors }: { opens: string; closes: string; blocked: string[]; disabledWindow?: boolean; disabledBlocked?: boolean; errors: { opens?: string; closes?: string; blocked?: string } }) {
  const [from, setFrom] = useState(opens);
  const [to, setTo] = useState(closes);
  const [dates, setDates] = useState(() => new Set(blocked));
  const toggle = (iso: string) => {
    const next = new Set(dates);
    if (!next.delete(iso)) next.add(iso);
    setDates(next);
  };
  const sorted = [...dates].sort();
  const windowField = (label: string, value: string, set: (v: string) => void, error?: string, min?: string) => (
    <div className="grid content-start gap-1.5">
      <span className="text-caption-1-semibold text-text-secondary">{label}</span>
      <div className="flex items-center gap-2">
        <DatePicker
          aria-label={label}
          value={toDate(value)}
          minValue={toDate(min ?? "") ?? undefined}
          onChange={(d: CalendarDate | null) => set(d ? d.toString() : "")}
          isDisabled={disabledWindow}
        />
        {value && !disabledWindow && <Button variant="ghost" size="small" onClick={() => set("")}>Clear</Button>}
      </div>
      <Err>{error}</Err>
    </div>
  );
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        {windowField("Booking opens on", from, setFrom, errors.opens)}
        {windowField("Booking closes after", to, setTo, errors.closes, from)}
      </div>
      <p className="m-0 -mt-2 text-body-regular text-text-secondary">Leave both empty to take bookings with no start or end date.</p>

      <div className="grid gap-4 md:grid-cols-[auto_1fr]">
        <div>
          <DateCalendar
            aria-label="Block a day"
            value={null}
            onChange={(d) => toggle(d.toString())}
            isDateUnavailable={(d) => dates.has(d.toString())}
            isDisabled={disabledBlocked}
          />
          <p className="m-0 mt-2 max-w-[326px] text-caption-1-medium text-text-tertiary">Pick a day to block it. Struck-through days are blocked; unblock them in the list.</p>
        </div>
        <div className="min-w-0">
          <TagGroup
            label={sorted.length ? `${sorted.length} blocked ${sorted.length === 1 ? "date" : "dates"}` : "Blocked dates"}
            emptyState="No blocked dates"
            onRemove={disabledBlocked ? undefined : (keys) => setDates(new Set(sorted.filter((d) => !keys.has(d))))}
          >
            {sorted.map((d) => <Tag key={d} id={d} textValue={`Unblock ${formatDate(d)}`}>{formatDate(d)}</Tag>)}
          </TagGroup>
          <Err>{errors.blocked}</Err>
        </div>
      </div>
      <input type="hidden" name="bookingOpensOn" value={from} disabled={disabledWindow} />
      <input type="hidden" name="bookingClosesOn" value={to} disabled={disabledWindow} />
      <input type="hidden" name="blockedDates" value={sorted.join("\n")} disabled={disabledBlocked} />
    </div>
  );
}
