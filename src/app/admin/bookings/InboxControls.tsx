"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RiFilter3Line } from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Drawer, DrawerBody, DrawerFooter, DrawerHeader } from "@/components/base/drawer/drawer";
import { Input } from "@/components/base/input/input";
import { Pagination } from "@/components/base/pagination/pagination";
import { SearchField } from "@/components/base/search-field/search-field";
import { Select, SelectItem } from "@/components/base/select/select";
import { Tab, TabList, Tabs } from "@/components/base/tabs/tabs";

export type TabLink = { key: string; label: string; count: number; href: string };
export type Filters = {
  status?: string;
  q?: string;
  exp?: string;
  method?: string;
  tripFrom?: string;
  tripTo?: string;
  recFrom?: string;
  recTo?: string;
  gmin?: string;
  gmax?: string;
  sort: string;
  dir: string;
};

/** Status tabs as links: the URL stays the source of truth, so counts, paging and the selected row survive a reload. */
export function StatusTabs({ tabs, selected }: { tabs: TabLink[]; selected: string }) {
  return (
    <Tabs selectedKey={selected}>
      <TabList aria-label="Filter by status">
        {tabs.map((t) => (
          <Tab key={t.key} id={t.key} href={t.href} count={t.count}>
            {t.label}
          </Tab>
        ))}
      </TabList>
    </Tabs>
  );
}

const Hidden = ({ values }: { values: Record<string, string | undefined> }) =>
  Object.entries(values).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null));

/** Search box plus a "Filters" button that slides the rest in from the side. Both submit a plain GET form. */
export function InboxToolbar({ filters, active, clearHref, experiences, methods, sorts }: {
  filters: Filters;
  active: number;
  clearHref?: string;
  experiences: { slug: string; title: string }[];
  methods: string[];
  sorts: { key: string; label: string; asc: string; desc: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState(filters.sort);
  const s = sorts.find((x) => x.key === sort) ?? sorts[0]!;
  const { q, ...rest } = filters;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <form action="/admin/bookings" role="search" className="min-w-0 flex-1 sm:max-w-80">
        <Hidden values={{ ...rest, sort: filters.sort === "received" ? undefined : filters.sort, dir: filters.dir === "desc" ? undefined : filters.dir }} />
        <SearchField name="q" aria-label="Search bookings" placeholder="Name, reference or contact" defaultValue={q} shape="rounded" />
      </form>
      <Button variant="secondary" leadingIcon={RiFilter3Line} onClick={() => setOpen(true)}>
        Filters{active > 0 ? ` · ${active}` : ""}
      </Button>
      {clearHref && (
        <ButtonLink variant="ghost" href={clearHref}>
          Clear all
        </ButtonLink>
      )}

      <Drawer placement="end" size="sm" isOpen={open} onOpenChange={setOpen} aria-label="Filter and sort bookings">
        <form action="/admin/bookings" className="flex h-full flex-col" onSubmit={() => setOpen(false)}>
          <DrawerHeader title="Filter and sort" />
          <DrawerBody className="grid content-start gap-4">
            <Hidden values={{ status: filters.status, q }} />
            <Select name="exp" label="Experience" defaultSelectedKey={filters.exp ?? ""}>
              <SelectItem id="">All experiences</SelectItem>
              {experiences.map((x) => (
                <SelectItem key={x.slug} id={x.slug}>{x.title}</SelectItem>
              ))}
            </Select>
            <Select name="method" label="Contact method" defaultSelectedKey={filters.method ?? ""}>
              <SelectItem id="">Any</SelectItem>
              {methods.map((m) => (
                <SelectItem key={m} id={m}>{m[0]!.toUpperCase() + m.slice(1)}</SelectItem>
              ))}
            </Select>
            <fieldset className="m-0 grid gap-2 border-0 p-0">
              <legend className="mb-1 text-caption-1-semibold text-text-secondary">Guests</legend>
              <div className="grid grid-cols-2 gap-2">
                <Input name="gmin" type="number" inputMode="numeric" aria-label="Minimum guests" placeholder="Min" defaultValue={filters.gmin} />
                <Input name="gmax" type="number" inputMode="numeric" aria-label="Maximum guests" placeholder="Max" defaultValue={filters.gmax} />
              </div>
            </fieldset>
            <fieldset className="m-0 grid gap-2 border-0 p-0">
              <legend className="mb-1 text-caption-1-semibold text-text-secondary">Trip date</legend>
              <div className="grid grid-cols-2 gap-2">
                <Input name="tripFrom" type="date" aria-label="Trip from" defaultValue={filters.tripFrom} />
                <Input name="tripTo" type="date" aria-label="Trip to" defaultValue={filters.tripTo} />
              </div>
            </fieldset>
            <fieldset className="m-0 grid gap-2 border-0 p-0">
              <legend className="mb-1 text-caption-1-semibold text-text-secondary">Received</legend>
              <div className="grid grid-cols-2 gap-2">
                <Input name="recFrom" type="date" aria-label="Received from" defaultValue={filters.recFrom} />
                <Input name="recTo" type="date" aria-label="Received to" defaultValue={filters.recTo} />
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-2">
              <Select name="sort" label="Sort by" selectedKey={sort} onSelectionChange={(k) => setSort(String(k))}>
                {sorts.map((x) => (
                  <SelectItem key={x.key} id={x.key}>{x.label}</SelectItem>
                ))}
              </Select>
              <Select name="dir" label="Order" defaultSelectedKey={filters.dir}>
                <SelectItem id="desc">{s.desc}</SelectItem>
                <SelectItem id="asc">{s.asc}</SelectItem>
              </Select>
            </div>
          </DrawerBody>
          <DrawerFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Apply</Button>
          </DrawerFooter>
        </form>
      </Drawer>
    </div>
  );
}

/** Numbered pages; each page is a URL. */
export function InboxPager({ page, totalPages, base }: { page: number; totalPages: number; base: string }) {
  const router = useRouter();
  return (
    <Pagination
      page={page}
      totalPages={totalPages}
      onChange={(p) => router.push(`${base}${base.includes("?") ? "&" : "?"}page=${p}`)}
      className="border-t border-separator-border px-4 py-3"
    />
  );
}
