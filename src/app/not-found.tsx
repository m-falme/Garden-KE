import type { Metadata } from "next";
import Link from "next/link";
import { Compass } from "lucide-react";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
    return (
        <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 px-5 text-center ">
            <span className="flex size-16 items-center justify-center rounded-full bg-secondary text-primary">
                <Compass className="size-8" aria-hidden="true" />
            </span>
            <h1 className="font-heading text-2xl font-bold">We could not find that page</h1>
            <p className="max-w-xs text-[15px] text-muted-foreground">
                The link may be old, or the address may be mistyped. Let&apos;s get you back to the gardens.
            </p>
            <Link href="/" className="flex h-12 w-full max-w-xs items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
            Back to explore
            </Link>
        </main>
    );
}