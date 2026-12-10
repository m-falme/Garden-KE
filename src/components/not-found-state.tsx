import Link from "next/link";
import { Compass } from "lucide-react";

export function NotFoundState() {
  return (
    <main className="mx-auto flex min-h-[70dvh] w-full max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-secondary text-primary">
        <Compass className="size-8" aria-hidden="true" />
      </span>
      <h1 className="font-heading text-title font-bold tracking-tight">
        We could not find that page
      </h1>
      <p className="max-w-sm text-[15px] leading-relaxed text-muted-foreground">
        The link may be old, or the address may be mistyped. Let&apos;s get you
        back to the gardens.
      </p>
      <Link
        href="/"
        className="flex h-12 w-full max-w-xs items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
      >
        Back to explore
      </Link>
    </main>
  );
}
