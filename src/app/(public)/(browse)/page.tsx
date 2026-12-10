import { Leaf } from "lucide-react";
import { ExploreView } from "@/components/explore-view";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/brand";
import { hasLivePublicSupabase } from "@/lib/env";
import { allowSampleBookings } from "@/lib/sample-bookings";
import { getActiveVenues } from "@/lib/queries/venues";
import { publicPageMetadata } from "@/lib/site";

export const metadata = publicPageMetadata({
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  path: "/",
  absoluteTitle: true,
});

export default async function ExplorePage() {
  const venues = hasLivePublicSupabase() ? await getActiveVenues() : [];

  return (
    <main className="px-5 pt-4">
      <header className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Leaf className="size-5" aria-hidden="true" />
        </span>
        <span className="font-heading text-[22px] font-bold tracking-tight">
          Bustani
        </span>
      </header>
      <h1 className="mt-4 font-heading text-[27px] leading-tight font-bold tracking-tight">
        Gardens and lawns for your next gathering
      </h1>
      <ExploreView
        venues={venues}
        sampleBookingsClosed={!allowSampleBookings()}
      />
    </main>
  );
}