import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import {
  CARD_IMAGE_SIZES,
  ListingImage,
  ListingPlaceholder,
} from "@/components/listing-image";
import { SampleListingBadge } from "@/components/sample-listing-badge";
import { SiteFooter } from "@/components/site-footer";
import { listingPhoto } from "@/lib/listing-images";
import { hasLivePublicSupabase } from "@/lib/env";
import { categoryLabel } from "@/lib/format";
import {
  vendorAreaLabel,
  vendorPageMetadata,
} from "@/lib/listing-metadata";
import { formatKes } from "@/lib/pricing";
import { NOINDEX } from "@/lib/site";
import { getActiveVendorIds, getVendorById } from "@/lib/queries/vendors";

type VendorPageProps = PageProps<"/vendors/[id]">;

const BUILD_ONLY_VENDOR_ID = "00000000-0000-4000-8000-000000000000";

export async function generateStaticParams() {
  if (!hasLivePublicSupabase()) {
    return [{ id: BUILD_ONLY_VENDOR_ID }];
  }

  const ids = await getActiveVendorIds();
  if (ids.length === 0) return [{ id: BUILD_ONLY_VENDOR_ID }];
  return ids.map(({ id }) => ({ id }));
}

export async function generateMetadata({
  params,
}: VendorPageProps): Promise<Metadata> {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success || !hasLivePublicSupabase()) {
    return { title: "Crew", robots: NOINDEX };
  }

  const vendor = await getVendorById(id);
  if (!vendor) return { title: "Crew", robots: NOINDEX };

  return vendorPageMetadata({
    id: vendor.id,
    name: vendor.name,
    description: vendor.description,
    areaLabel: `Serves ${vendorAreaLabel(vendor.area_coverage)}`,
    priceKes: vendor.client_price_kes,
    isSimulated: vendor.is_simulated,
  });
}

export default function VendorPage({ params }: VendorPageProps) {
  return (
    <>
      <Suspense fallback={<VendorSkeleton />}>
        <VendorDetails params={params} />
      </Suspense>
      <SiteFooter />
    </>
  );
}

async function VendorDetails({ params }: { params: VendorPageProps["params"] }) {
  const { id } = await params;

  if (!z.uuid().safeParse(id).success || !hasLivePublicSupabase()) {
    notFound();
  }

  const vendor = await getVendorById(id);
  if (!vendor) notFound();

  const areas = vendorAreaLabel(vendor.area_coverage);
  const photo = listingPhoto(vendor.image_url, vendor.image_alt, vendor.name);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-4 sm:px-6">
      <Link
        href="/vendors"
        className="mb-4 inline-flex h-11 items-center gap-2 text-sm font-semibold text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All vendors
      </Link>

      <div className="relative aspect-[3/2] overflow-hidden rounded-3xl bg-muted">
        {photo ? (
          <ListingImage src={photo.src} alt={photo.alt} sizes={CARD_IMAGE_SIZES} preload />
        ) : (
          <ListingPlaceholder label={`${vendor.name}. No photo yet.`} />
        )}
        {vendor.is_simulated && (
          <SampleListingBadge className="absolute bottom-3 left-3 z-10" />
        )}
      </div>

      <header className="mt-5 flex flex-col gap-2">
        <p className="text-sm font-semibold text-primary">
          {categoryLabel(vendor.category)}
        </p>
        <h1 className="font-heading text-title font-bold tracking-tight">
          {vendor.name}
        </h1>
        <p className="text-sm text-muted-foreground">Serves {areas}</p>
        <p className="text-[15px] font-semibold">
          {formatKes(vendor.client_price_kes)}
        </p>
      </header>

      {vendor.description !== "" && (
        <p className="mt-6 text-[15px] leading-relaxed text-muted-foreground">
          {vendor.description}
        </p>
      )}

      {vendor.is_simulated ? (
        <section className="mt-6 mb-10 flex flex-col gap-2 rounded-2xl border bg-card p-4">
          <h2 className="font-heading text-xl font-bold">Booking is closed</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            This is a sample listing, so you can see how a crew looks. It is
            not a real vendor, and we cannot take a booking or an inquiry for
            it.
          </p>
        </section>
      ) : (
        <p className="mt-6 mb-10 text-sm leading-relaxed text-muted-foreground">
          You add this crew on a garden page when you send a request. The price
          is the add-on, not the hire of a garden. Bustani does not take a
          booking for a vendor on its own.
        </p>
      )}
    </main>
  );
}

function VendorSkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl animate-pulse px-4 pt-6 sm:px-6" aria-hidden="true">
      <div className="aspect-[3/2] rounded-3xl bg-muted" />
      <div className="mt-4 h-8 w-2/3 rounded-lg bg-muted" />
      <div className="mt-3 h-4 w-1/2 rounded-lg bg-muted" />
    </div>
  );
}
