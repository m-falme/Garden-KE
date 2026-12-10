import { Suspense } from "react";
import { ExploreView } from "@/components/explore-view";
import { HomeHero } from "@/components/home-hero";
import { HowItWorks } from "@/components/how-it-works";
import { ListingSkeleton } from "@/components/listing-skeleton";
import { TrustNotes } from "@/components/trust-notes";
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
    <main className="pb-6">
      <HomeHero />
      <HowItWorks />
      <TrustNotes />
      <Suspense
        fallback={
          <div className="mx-auto mt-10 w-full max-w-6xl px-4 sm:px-6">
            <ListingSkeleton />
          </div>
        }
      >
        <ExploreView
          venues={venues}
          sampleBookingsClosed={!allowSampleBookings()}
        />
      </Suspense>
    </main>
  );
}
