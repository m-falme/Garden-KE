import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff} from "lucide-react";

export const metadata: Metadata = {
    title: "Offline",
    robots: { index: false },
};

export default function OfflinePage() {
    return (
        <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-5 text-center ">
            <span className="flex size-16 items-center justify-center rounded-full bg-secondary text-primary">
                <WifiOff className="size-8" aria-hidden="true" />
            </span>
            <h1 className="font-heading text-2xl font-bold">You are offline</h1>
            <p className="max-w-xs text-[15px] text-muted-foreground">
                We cannot reach Bustani right now. Pages you have already opened still
                work. Reconnect to see the rest.
            </p>
            <div className="flex w-flex-col gap-3">
                <a href="" className="flex h-12 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground" >
                    Try again
                </a>
                <Link href="/" className="flex h-12 items-center justify-center text-sm font-semibold text-primary">
                Back to explore
                </Link>
            </div>
        </main>
    );
}
