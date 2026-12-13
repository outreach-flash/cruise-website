import type { Metadata } from "next";
import { Suspense } from "react";
import { numerals } from "../fonts";
import { getStaffUser } from "@/lib/auth/dal";
import { AdminShell, type NavItem } from "./AdminShell";
import "./admin.css";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false, follow: false } };

/** App shell: the root layout's SiteChrome leaves out the marketing header, footer and smooth scroll on /admin. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className={numerals.variable}>
      <Suspense fallback={<div className="admin min-h-dvh" />}>
        <Shell>{children}</Shell>
      </Suspense>
    </div>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const user = await getStaffUser();
  // Login and setup pages have no session: no sidebar.
  if (!user) return <div className="admin min-h-dvh px-4 py-6 sm:px-8 sm:py-8"><div className="mx-auto max-w-[1180px]">{children}</div></div>;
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
    <AdminShell items={items} user={{ name: user.name, email: user.email, role: user.role }}>
      {children}
    </AdminShell>
  );
}
