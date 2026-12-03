import type { Metadata } from "next";
import { BookingLookupForm } from "@/components/booking-lookup-form";

export const metadata: Metadata = {
    title: "My bookings",
    robots: { index: false },
};

export default function BookingPage() {
    return (
        <main className="px-5 pt-6">
            <h1 className="font-heading text-[27px] leading-tight font-bold tracking-tight">
                My bookings
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
                Enter the reference we gave you you and the phone number you booked with.
            </p>
            <BookingLookupForm />
        </main>
    );
}