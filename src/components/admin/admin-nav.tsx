"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Overview", exact: true },
  { href: "/admin/bookings", label: "Bookings", exact: false },
  { href: "/admin/listings", label: "Photos", exact: false },
] as const;

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin" className="flex flex-wrap gap-2 text-sm font-medium">
      {LINKS.map((link) => {
        const current = link.exact
          ? pathname === link.href
          : pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={current ? "page" : undefined}
            className={`inline-flex h-10 items-center rounded-full px-3 ${
              current ? "bg-secondary text-secondary-foreground" : ""
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
