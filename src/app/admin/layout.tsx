import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { numerals } from "../fonts";
import { getStaffUser } from "@/lib/auth/dal";
import { AdminNav, type NavItem } from "./AdminNav";
import { Badge } from "./components";
import { SignOutButton } from "./SignOutButton";
import "./admin.css";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false, follow: false } };

/** App shell: the root layout's SiteChrome leaves out the marketing header, footer and smooth scroll on /admin. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className={`admin ${numerals.variable} min-h-dvh text-ink-950 lg:flex`}>
      <Suspense fallback={null}>
        <Sidebar />
      </Suspense>
      {/* Not a second <main>: SiteChrome already renders <main id="main">, and the skip link targets that one. */}
      <div className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-[1180px]">{children}</div>
      </div>
    </div>
  );
}

async function Sidebar() {
  const user = await getStaffUser();
  if (!user) return null;
  const items: NavItem[] = [
    { href: "/admin", label: "Dashboard", icon: "dashboard" },
    { href: "/admin/experiences", label: "Experiences", icon: "experiences" },
    ...(user.role === "owner"
      ? ([
          { href: "/admin/bookings", label: "Bookings", icon: "bookings" },
          { href: "/admin/booking-fields", label: "Booking fields", icon: "fields" },
          { href: "/admin/staff", label: "Staff", icon: "staff" },
        ] satisfies NavItem[])
      : []),
  ];
  return (
    <aside className="flex flex-col gap-3 bg-ink-950 px-4 py-3 text-white lg:sticky lg:top-0 lg:h-dvh lg:w-[248px] lg:flex-none lg:gap-8 lg:px-4 lg:py-6">
      <div className="flex items-center justify-between gap-4 lg:px-3">
        <Link href="/admin" className="font-display text-[20px] leading-none">
          The Waterline
        </Link>
              </div>
      <AdminNav items={items} />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-700 pt-3 lg:mt-auto lg:grid lg:px-3 lg:pt-4">
        <div className="min-w-0 max-lg:hidden">
          <p className="m-0 truncate font-bold">{user.name}</p>
          <p className="m-0 mb-2 truncate text-[12px] text-mist">{user.email}</p>
          <Badge tone={user.role} />
        </div>
        <SignOutButton />
      </div>
    </aside>
  );
}
