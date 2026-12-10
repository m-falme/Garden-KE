import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { signOutAdmin } from "@/app/actions/admin-auth";
import { requireAdmin } from "@/lib/auth/admin";

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading...</p>}>
      <AuthorizedPanel>{children}</AuthorizedPanel>
    </Suspense>
  );
}

async function AuthorizedPanel({ children }: { children: ReactNode }) {
  await requireAdmin();

  return (
    <div className="flex flex-col gap-6 py-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div className="flex items-center gap-6">
          <span className="font-heading text-xl font-bold">
            Bustani control room
          </span>
          <nav aria-label="Admin" className="flex gap-4 text-sm font-medium">
            <Link href="/admin">Overview</Link>
            <Link href="/admin/bookings">Bookings</Link>
            <Link href="/admin/listings">Photos</Link>
          </nav>
        </div>
        <form action={signOutAdmin}>
          <button
            type="submit"
            className="h-11 rounded-full border px-5 text-sm font-medium"
          >
            Sign out
          </button>
        </form>
      </header>
      <Suspense
        fallback={<p className="text-sm text-muted-foreground">Loading...</p>}
      >
        {children}
      </Suspense>
    </div>
  );
}