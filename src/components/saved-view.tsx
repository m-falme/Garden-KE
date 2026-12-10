"use client";

import Link from "next/link";
import { VenueCard } from "@/components/venue-card";
import type { PublicVenue } from "@/lib/queries/venues";
import { useSavedVenues } from "@/lib/saved-venues";

export function SavedView({ venues }: { venues: PublicVenue[] }) {
    const { saved, isReady } = useSavedVenues();

    if (!isReady) {
        return null;
    }

    const visible = venues.filter((venue) => saved.includes(venue.slug));

    if (visible.length === 0) {
        return (
            <div className="mt-8 flex flex-col items-center gap-4 rounded-3xl border bg-card p-8 text-center">
                <p className="font-heading text-lg font-bold">Nothing saved yet</p>
                <p className="text-sm text-muted-foreground">
                    Tap the heart on any space to keep it here for later.
                </p>
                <Link href="/" className="flex h-12 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground" >
                    Explore spaces
                </Link>
            </div>
        );
    }

    return (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((venue, index) => (
                <VenueCard key={venue.id} venue={venue} preload={index === 0} />
            ))}
        </div>
    );
}