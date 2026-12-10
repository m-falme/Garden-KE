import type { Metadata } from "next";
import { SavedView } from "@/components/saved-view";
import { hasLivePublicSupabase } from "@/lib/env";
import { getActiveVenues } from "@/lib/queries/venues";
import { publicPageMetadata } from "@/lib/site";

export const metadata: Metadata = publicPageMetadata({
  title: "Saved spaces",
  description: "Kept on this phone, ready when you plan your event.",
  path: "/saved",
});

export default async function SavedPage() {
  const venues = hasLivePublicSupabase() ? await getActiveVenues() : [];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6">
      <h1 className="font-heading text-title font-bold tracking-tight">
        Saved spaces
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Kept on this phone, ready when you plan your event.
      </p>
      <SavedView venues={venues} />
    </main>
  );
}