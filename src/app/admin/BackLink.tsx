import { Breadcrumb, BreadcrumbItem } from "@/components/base/breadcrumb/breadcrumb";

/** Breadcrumb back to the list; the current page's name is the page's own heading. */
export function BackLink({ href, parent }: { href: string; parent: string }) {
  return (
    <Breadcrumb className="mb-4">
      <BreadcrumbItem href="/admin">Admin</BreadcrumbItem>
      <BreadcrumbItem href={href}>{parent}</BreadcrumbItem>
    </Breadcrumb>
  );
}
