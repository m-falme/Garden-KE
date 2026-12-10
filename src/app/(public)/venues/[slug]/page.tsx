import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin } from "lucide-react";
import { EventBuilder } from "@/components/event-builder";
import { SiteFooter } from "@/components/site-footer";
import { SampleListingBadge } from "@/components/sample-listing-badge";
import { VenueGallery } from "@/components/venue-gallery";
import { hasLivePublicSupabase } from "@/lib/env";
import { readGallery, venuePhotoList } from "@/lib/listing-images";
import {
  jsonLdHtml,
  venueJsonLd,
  venueListingFromRow,
  venuePageMetadata,
} from "@/lib/listing-metadata";
import { allowSampleBookings } from "@/lib/sample-bookings";
import { getVendorsForArea } from "@/lib/queries/vendors";
import { getActiveVenueSlugs, getVenueBySlug } from "@/lib/queries/venues";
import { NOINDEX, getSiteUrl } from "@/lib/site";
import { SPACE_LABELS, getInclusions } from "@/lib/venue-display";

type VenuePageProps = PageProps<"/venues/[slug]">;

// Cache Components rejects an empty generateStaticParams result. Without a
// live database, prerender one inert slug so real venues still render on demand.
const BUILD_ONLY_SLUG = "__build_only__";

export async function generateStaticParams() {
  if (!hasLivePublicSupabase()) {
    return [{ slug: BUILD_ONLY_SLUG }];
  }

  const slugs = await getActiveVenueSlugs();
  return slugs.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: VenuePageProps): Promise<Metadata> {
  const { slug } = await params;
  if (!hasLivePublicSupabase()) return { title: "Space", robots: NOINDEX };

  const venue = await getVenueBySlug(slug);
  if (!venue) return { title: "Space", robots: NOINDEX };
  return venuePageMetadata(venueListingFromRow(venue));
}

export default function VenuePage({ params }: VenuePageProps) {
  return (
    <>
      <Suspense fallback={<VenueSkeleton />}>
        <VenueDetails params={params} />
      </Suspense>
      <SiteFooter />
    </>
  );
}

async function VenueDetails({ params }: { params: VenuePageProps["params"] }) {
  const { slug } = await params;

  if (!hasLivePublicSupabase()) {
    notFound();
  }

  const venue = await getVenueBySlug(slug);

  if (!venue) {
    notFound();
  }

  const vendors = await getVendorsForArea(venue.area);
  const sampleBookingsAllowed = allowSampleBookings();

  const photos = venuePhotoList({
    ...venue,
    gallery: readGallery(venue.gallery),
  });
  const listing = venueListingFromRow(venue);

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdHtml(venueJsonLd(listing, getSiteUrl().origin)),
        }}
      />
      <div className="relative">
        <VenueGallery
          title={venue.title}
          photos={photos}
          showSampleBadge={venue.is_simulated}
        />
        <Link
          href="/"
          aria-label="Back to explore"
          className="absolute top-4 left-4 z-20 flex size-11 items-center justify-center rounded-full bg-background/90 text-foreground"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>
      </div>

      <div className="relative -mt-6 flex flex-col gap-6 rounded-t-3xl bg-background px-5 pt-6">
        <header className="flex flex-col gap-2">
          {venue.is_simulated && (
            <SampleListingBadge className="bg-secondary text-secondary-foreground" />
          )}
          <h1 className="font-heading text-[28px] leading-tight font-bold tracking-tight">
            {venue.title}
          </h1>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="size-4" aria-hidden="true" />
            {venue.area}, Nairobi · {SPACE_LABELS[venue.space_type]} · up to{" "}
            {venue.capacity_max} guests
          </p>
          <p className="text-[15px] font-semibold">
            From KES {venue.base_price_kes.toLocaleString("en-KE")} / day
          </p>
        </header>

        <p className="text-[15px] leading-relaxed text-muted-foreground">
          {venue.description}
        </p>

        <section aria-labelledby="included-heading" className="flex flex-col gap-3">
          <h2 id="included-heading" className="font-heading text-xl font-bold">
            What&apos;s included
          </h2>
          <dl className="grid grid-cols-2 gap-2.5">
            {getInclusions(venue).map((item) => (
              <div key={item.label} className="rounded-2xl border bg-card p-3.5">
                <dt className="text-sm font-semibold">{item.label}</dt>
                <dd className="text-[13px] text-muted-foreground">{item.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {venue.is_simulated && !sampleBookingsAllowed ? (
          <section
            aria-labelledby="sample-heading"
            className="mb-10 flex flex-col gap-2 rounded-2xl border bg-card p-4"
          >
            <h2 id="sample-heading" className="font-heading text-xl font-bold">
              Booking is closed
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              This is a sample listing, so you can see how a space looks. It is
              not a real garden, and we cannot take a booking or an inquiry for
              it.
            </p>
          </section>
        ) : (
          <>
            {venue.is_simulated && (
              <p className="rounded-2xl bg-secondary p-4 text-sm text-secondary-foreground">
                This is a sample listing. Booking is open only because this
                environment is in demo mode.
              </p>
            )}
            <EventBuilder
              venue={venue}
              vendors={vendors}
              sampleBookingsAllowed={sampleBookingsAllowed}
            />
          </>
        )}
      </div>
    </main>
  );
}

function VenueSkeleton() {
  return (
    <div className="animate-pulse" aria-hidden="true">
      <div className="h-72 bg-muted" />
      <div className="flex flex-col gap-3 px-5 pt-6">
        <div className="h-8 w-3/4 rounded-lg bg-muted" />
        <div className="h-4 w-1/2 rounded-lg bg-muted" />
      </div>
    </div>
  );
}