"use client"

import Link from "next/link";
import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";

type ErrorPageProps = {
    error: Error & { digest?: string };
    reset: () => void;
};

export default function ErrorPage({ error, reset }: ErrorPageProps) {
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
            <title>Something went wrong · Bustani</title>
            <meta name="robots" content="noindex, nofollow" />
            <span className="flex size-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <TriangleAlert className="size-8" aria-hidden="true" />
            </span>
            <h1 className="font-heading text-2xl font-bold">Something went wrong</h1>
            <p className="max-w-xs text-[15px] text-muted-foreground">
                That was our mistake, not yours. Please try again in a moment.
            </p>
            {error.digest && (
                <p className="text-xs text-muted-foreground">
                    Error code: <span className="font-mono">{error.digest}</span>
                </p>
            )}
            <div className="flex w-full max-w-xs flex-col gap-3">
                <button type="button" onClick={() => reset()} className="h-12 w-full rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                Try again
                </button>
                <Link href="/" className="flex h-12 items-center justify-center text-sm font-semibold text-primary">
                Back to explore
                </Link>
            </div>
        </main>
    );
}