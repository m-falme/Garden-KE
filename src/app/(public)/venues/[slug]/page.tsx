import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Users } from "lucide-react";
import { EventBuilder } from "@/components/event-builder";
import { SiteFooter } from "@/components/site-footer";
import { SampleListingBadge } from "@/components/sample-listing-badge";
import { VenueGallery } from "@/components/venue-gallery";
import { PriceBreakdown } from "@/components/price-breakdown";
import { hasLivePublicSupabase } from "@/lib/env";
import { readGallery, venuePhotoList } from "@/lib/listing-images";
import {
  jsonLdHtml,
  venueJsonLd,
  venueListingFromRow,
  venuePageMetadata,
} from "@/lib/listing-metadata";
import { formatKes } from "@/lib/pricing";
import { allowSampleBookings } from "@/lib/sample-bookings";
import { getVendorsForArea } from "@/lib/queries/vendors";
import { getActiveVenueSlugs, getVenueBySlug } from "@/lib/queries/venues";
import { NOINDEX, getSiteUrl } from "@/lib/site";
import { formatPlace } from "@/lib/place";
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
    <div className="pb-56 lg:pb-0">
      <Suspense fallback={<VenueSkeleton />}>
        <VenueDetails params={params} />
      </Suspense>
      <SiteFooter />
    </div>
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
  const closed = venue.is_simulated && !sampleBookingsAllowed;
  const listing = venueListingFromRow(venue);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdHtml(venueJsonLd(listing, getSiteUrl().origin)),
        }}
      />
      <Link
        href="/"
        className="mb-3 inline-flex h-11 items-center gap-2 text-sm font-semibold text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All spaces
      </Link>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.75fr)] lg:items-start">
        <VenueGallery
          title={venue.title}
          photos={photos}
          showSampleBadge={venue.is_simulated}
        />

        <header className="flex flex-col gap-4 lg:sticky lg:top-20">
          {venue.is_simulated && (
            <SampleListingBadge className="bg-secondary text-secondary-foreground" />
          )}
          <div className="flex flex-col gap-2">
            <h1 className="font-heading text-title font-bold tracking-tight">
              {venue.title}
            </h1>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin className="size-4 shrink-0" aria-hidden="true" />
              {formatPlace(venue.area)} · {SPACE_LABELS[venue.space_type]}
            </p>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Users className="size-4 shrink-0" aria-hidden="true" />
              Up to {venue.capacity_max} guests
            </p>
            <p className="text-base font-semibold">
              From {formatKes(venue.base_price_kes)} / day
            </p>
          </div>
          <div className="rounded-3xl border bg-card p-4">
            <PriceBreakdown
              totalKes={venue.base_price_kes}
              heading="Space only, before crew"
            />
            {!closed && (
              <a
                href="#request-form"
                className="mt-4 flex h-12 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground lg:hidden"
              >
                Check dates
              </a>
            )}
          </div>
        </header>
      </div>

      <p className="mt-8 max-w-3xl text-base leading-relaxed text-muted-foreground">
        {venue.description}
      </p>

      <section aria-labelledby="included-heading" className="mt-8 flex flex-col gap-3">
        <h2 id="included-heading" className="font-heading text-xl font-bold">
          What&apos;s included
        </h2>
        <dl className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {getInclusions(venue).map((item) => (
            <div key={item.label} className="rounded-2xl border bg-card p-3.5">
              <dt className="text-sm font-semibold">{item.label}</dt>
              <dd className="text-[13px] text-muted-foreground">{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {closed ? (
        <section
          aria-labelledby="sample-heading"
          className="mt-8 mb-10 flex flex-col gap-2 rounded-3xl border bg-card p-4"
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
        <div className="mt-8 flex flex-col gap-4">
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
        </div>
      )}
    </main>
  );
}

function VenueSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl animate-pulse px-4 pt-6 sm:px-6" aria-hidden="true">
      <div className="aspect-[3/2] rounded-3xl bg-muted lg:aspect-[16/10]" />
      <div className="mt-4 h-8 w-2/3 rounded-lg bg-muted" />
      <div className="mt-2 h-4 w-1/2 rounded-lg bg-muted" />
    </div>
  );
}
