import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { SampleListingBadge } from "@/components/sample-listing-badge";
import { SiteFooter } from "@/components/site-footer";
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

  return (
    <main className="px-5 pt-4">
      <Link
        href="/"
        aria-label="Back to explore"
        className="flex size-11 items-center justify-center rounded-full bg-card text-foreground"
      >
        <ArrowLeft className="size-5" aria-hidden="true" />
      </Link>

      <header className="mt-4 flex flex-col gap-2">
        {vendor.is_simulated && (
          <SampleListingBadge className="bg-secondary text-secondary-foreground" />
        )}
        <p className="text-sm font-semibold text-primary">
          {categoryLabel(vendor.category)}
        </p>
        <h1 className="font-heading text-[28px] leading-tight font-bold tracking-tight">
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
    <div className="animate-pulse px-5 pt-4" aria-hidden="true">
      <div className="size-11 rounded-full bg-muted" />
      <div className="mt-4 h-8 w-3/4 rounded-lg bg-muted" />
      <div className="mt-3 h-4 w-1/2 rounded-lg bg-muted" />
    </div>
  );
}
