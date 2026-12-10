import Link from "next/link";
import { LEGAL_NAV } from "@/lib/legal-nav";

const LINK_CLASS =
  "text-sm font-semibold text-primary underline decoration-primary/40 underline-offset-2";

export function SiteFooter() {
  return (
    <footer className="mt-8 border-t px-5 pt-6 pb-8">
      <nav aria-label="Legal" className="flex flex-col gap-2">
        {LEGAL_NAV.map((item) => (
          <Link key={item.href} href={item.href} className={`w-fit ${LINK_CLASS}`}>
            {item.label}
          </Link>
        ))}
      </nav>
      <p className="mt-3 text-xs text-muted-foreground">
        Gardens and event spaces in Kenya.
      </p>
    </footer>
  );
}
