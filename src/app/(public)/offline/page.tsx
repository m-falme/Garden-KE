import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { ReloadButton } from "./reload-button";

export const metadata: Metadata = {
    title: "Offline",
    robots: { index: false, follow: false },
};

export default function OfflinePage() {
    return (
        <>
        <main className="mx-auto flex min-h-[70dvh] w-full max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-secondary text-primary">
                <WifiOff className="size-8" aria-hidden="true" />
            </span>
            <h1 className="font-heading text-2xl font-bold">You are offline</h1>
            <p className="max-w-xs text-[15px] text-muted-foreground">
                We cannot reach Bustani right now. Pages you have already opened still
                work. Reconnect to see the rest.
            </p>
            <div className="flex w-full max-w-xs flex-col gap-3">
                <ReloadButton className="h-12 w-full rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                    Try again
                </ReloadButton>
                <Link href="/" className="flex h-12 items-center justify-center text-sm font-semibold text-primary">
                Back to explore
                </Link>
            </div>
        </main>
        <SiteFooter />
        </>
    );
}
