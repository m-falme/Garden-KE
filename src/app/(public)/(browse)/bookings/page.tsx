import { Suspense } from "react";
import type { Metadata } from "next";
import { BookingLookupForm } from "@/components/booking-lookup-form";

export const metadata: Metadata = {
    title: "My bookings",
    robots: { index: false, follow: false },
};

type BookingPageProps = {
    searchParams: Promise<{ notice?: string | string[] }>;
};

export default function BookingPage({ searchParams }: BookingPageProps) {
    return (
        <main className="mx-auto w-full max-w-xl px-4 pt-6 sm:px-6">
            <h1 className="font-heading text-title font-bold tracking-tight">
                My bookings
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
                Enter the reference we gave you and the phone number you booked with.
            </p>
            <Suspense fallback={null}>
                <AccessNotice searchParams={searchParams} />
            </Suspense>
            <BookingLookupForm />
        </main>
    );
}

async function AccessNotice({ searchParams }: BookingPageProps) {
    const { notice } = await searchParams;
    if (notice !== "access") return null;

    return (
        <p className="mt-4 rounded-xl bg-secondary p-3 text-sm text-secondary-foreground">
            Enter the reference and phone number for that booking to open it.
        </p>
    );
}