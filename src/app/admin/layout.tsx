import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getStaffUser } from "@/lib/auth/dal";
import { SignOutButton } from "./SignOutButton";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

/** Plain shell: the root layout's SiteChrome leaves out the marketing header, footer and smooth scroll on /admin. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-dvh bg-paper text-ink-950">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-mist px-6 py-4">
        <Link href="/admin" className="font-display text-[20px]">
          The Waterline · Admin
        </Link>
        <Suspense fallback={null}>
          <StaffNav />
        </Suspense>
      </header>
      <div className="mx-auto max-w-5xl px-6 py-12">{children}</div>
    </div>
  );
}

async function StaffNav() {
  const user = await getStaffUser();
  if (!user) return null;
  const links = [
    { href: "/admin/experiences", label: "Experiences" },
    ...(user.role === "owner"
      ? [
          { href: "/admin/bookings", label: "Bookings" },
          { href: "/admin/staff", label: "Staff" },
        ]
      : []),
  ];
  return (
    <nav aria-label="Admin" className="flex flex-wrap items-center gap-6 text-[14px]">
      {links.map((link) => (
        <Link key={link.href} href={link.href} className="hover:text-copper">
          {link.label}
        </Link>
      ))}
      <span className="text-ink-700">{user.name}</span>
      <SignOutButton />
    </nav>
  );
}
