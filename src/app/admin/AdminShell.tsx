"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { RiCalendarCheckLine, RiDashboardLine, RiInputField, RiMenuLine, RiSailboatLine, RiTeamLine } from "@remixicon/react";
import { DashboardSidebar, type DashboardNavItem } from "@/components/application/dashboard/dashboard-sidebar";
import { Avatar } from "@/components/base/avatar/avatar";
import { Button } from "@/components/base/buttons/button";
import { Drawer } from "@/components/base/drawer/drawer";
import { Toaster } from "@/components/base/toast/toast";
import { SignOutButton } from "./SignOutButton";

const ICONS = { dashboard: RiDashboardLine, experiences: RiSailboatLine, bookings: RiCalendarCheckLine, fields: RiInputField, staff: RiTeamLine };

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS };
export type ShellUser = { name: string; email: string; role: string };

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}

/** Sidebar on desktop, a menu drawer on phones. Icons are mapped here because components can't cross the server boundary. */
export function AdminShell({ items, user, children }: { items: NavItem[]; user: ShellUser; children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const rows: DashboardNavItem[] = items.map((i) => ({ key: i.href, label: i.label, href: i.href, icon: ICONS[i.icon] }));
  const selected = items.findLast((i) => (i.href === "/admin" ? pathname === "/admin" : pathname.startsWith(i.href)))?.href;

  const account = (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar size="md" color="neutral" initials={initials(user.name)} />
      <span className="min-w-0">
        <span className="block truncate text-body-medium text-text-primary">{user.name}</span>
        <span className="block truncate text-caption-1-medium capitalize text-text-tertiary">{user.role}</span>
      </span>
    </div>
  );
  const footer = (
    <div className="flex items-center justify-between gap-2 border-t border-separator-border pt-3">
      <span className="truncate text-caption-1-medium text-text-tertiary">{user.email}</span>
      <SignOutButton />
    </div>
  );
  const sidebar = (mobile: boolean) => (
    <DashboardSidebar
      items={rows}
      selected={selected}
      account={account}
      footer={footer}
      showThemeToggle={false}
      mobile={mobile}
      onClose={() => setOpen(false)}
      flat={mobile}
      fluid={mobile}
      className={mobile ? undefined : "rounded-none border-0 border-e border-separator-border bg-background-primary-default p-2 shadow-none"}
    />
  );

  return (
    <div className="admin min-h-dvh bg-background-secondary-default text-text-primary lg:flex">
      <div className="hidden lg:sticky lg:top-0 lg:block lg:h-dvh">{sidebar(false)}</div>
      <div className="flex items-center justify-between border-b border-separator-border bg-background-primary-default px-4 py-2 lg:hidden">
        <span className="font-display text-[20px]">The Waterline</span>
        <Button variant="ghost" iconOnly leadingIcon={RiMenuLine} aria-label="Open menu" onClick={() => setOpen(true)} />
      </div>
      <Drawer placement="start" size="sm" aria-label="Admin menu" isOpen={open} onOpenChange={setOpen}>
        {sidebar(true)}
      </Drawer>
      {/* Not a second <main>: SiteChrome already renders <main id="main">, and the skip link targets that one. */}
      <div className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        <div className="mx-auto max-w-[1180px]">{children}</div>
      </div>
      <Toaster position="bottom-start" />
    </div>
  );
}
