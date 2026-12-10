import Link from "next/link";
import { LEGAL_NAV } from "@/lib/legal-nav";

const LINK_CLASS =
  "text-sm font-semibold text-primary underline decoration-primary/40 underline-offset-2";

const EXPLORE = [
  { href: "/", label: "Spaces" },
  { href: "/vendors", label: "Vendors" },
  { href: "/saved", label: "Saved" },
  { href: "/bookings", label: "My bookings" },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-10 border-t bg-sand">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
        <div className="flex flex-col gap-2">
          <p className="font-heading text-lg font-bold">Bustani</p>
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            Gardens and event spaces in Kenya. A quote holds the date for 24
            hours. The deposit is 30%. The rest is paid on the day.
          </p>
        </div>
        <nav aria-label="Explore" className="flex flex-col gap-2">
          <p className="text-sm font-semibold">Explore</p>
          {EXPLORE.map((item) => (
            <Link key={item.href} href={item.href} className={`w-fit ${LINK_CLASS}`}>
              {item.label}
            </Link>
          ))}
        </nav>
        <nav aria-label="Legal" className="flex flex-col gap-2">
          <p className="text-sm font-semibold">Legal</p>
          {LEGAL_NAV.map((item) => (
            <Link key={item.href} href={item.href} className={`w-fit ${LINK_CLASS}`}>
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
