"use client";

import "./globals.css";

type GlobalErrorProps = {
    error: Error & { digest?: string };
    reset: () => void;
};

export default function GlobalError({ error, reset }: GlobalErrorProps) {
    return (
        <html lang="en-KE">
            <head>
                <meta name="robots" content="noindex, nofollow" />
                <title>Something went wrong · Bustani</title>
            </head>
            <body className="bg-background text-foreground">
                <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
                    <h1 className="text-2xl font-bold">Something went wrong</h1>
                    <p className="max-w-xs text-[15px] text-muted-foreground">
                        Please try again in a moment.
                    </p>
                    {error.digest && (
                        <p className="text-xs text-muted-foreground">
                            Error code: {error.digest}
                        </p>
                    )}
                    <button type="button" onClick={() => reset()} className="h-12 w-full max-w-xs rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                        Try again
                    </button>
                </main>
            </body>
        </html>
    );
}