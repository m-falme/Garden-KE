import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { hasBookingAccess } from "@/lib/booking-access";
import { Check } from "lucide-react";
import { z } from "zod";
import { SiteFooter } from "@/components/site-footer";
import { SummaryRow } from "@/components/summary-row";
import {
  categoryLabel,
  clientAddonLabel,
  formatEventDate,
} from "@/lib/format";
import { formatKes } from "@/lib/pricing";
import { getBookingSummary } from "@/lib/queries/booking-summary";

export const metadata: Metadata = {
  title: "Request sent",
  robots: { index: false, follow: false },
};

type RequestSentPageProps = { params: Promise<{ id: string }> };

export default function RequestSentPage({ params }: RequestSentPageProps) {
  return (
    <>
      <Suspense fallback={<SummarySkeleton />}>
        <Summary params={params} />
      </Suspense>
      <SiteFooter />
    </>
  );
}

async function Summary({ params }: RequestSentPageProps) {
  const { id } = await params;

  if (!z.uuid().safeParse(id).success) {
    notFound();
  }

  if (!(await hasBookingAccess(id))) {
    redirect("/bookings?notice=access");
  }

  const booking = await getBookingSummary(id);

  if (!booking) {
    notFound();
  }

  const hasVenueChefs = booking.booking_addons.some(
    (addon) => addon.fulfillment_type === "venue_included",
  );

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-18 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="size-9" aria-hidden="true" />
        </span>
        <h1 className="font-heading text-title font-bold tracking-tight">
          Request sent
        </h1>
        <p className="max-w-md text-[15px] leading-relaxed text-muted-foreground">
          We&apos;ve received your request for {booking.venues.title}. Keep your
          reference and look it up under My bookings to see the quote when it
          is ready. The app does not send a text or WhatsApp.
        </p>
        <p className="flex h-10 items-center gap-2 rounded-full bg-secondary px-4 text-sm text-secondary-foreground">
          Reference
          <span className="font-semibold tracking-wide">
            {booking.reference_code}
          </span>
        </p>
      </div>

      <dl className="rounded-2xl border bg-card px-4">
        <SummaryRow label="Space" value={booking.venues.title} />
        <SummaryRow label="Date" value={formatEventDate(booking.event_date)} />
        <SummaryRow
          label="Guests"
          value={`${booking.guest_count} · ${booking.event_type}`}
        />
        {booking.booking_addons.map((addon) => (
          <SummaryRow
            key={addon.category}
            label={categoryLabel(addon.category)}
            value={clientAddonLabel(addon)}
          />
        ))}
        <div className="flex items-baseline justify-between gap-4 py-4">
          <dt className="text-sm text-muted-foreground">Estimated total</dt>
          <dd className="font-heading text-[22px] font-bold">
            {formatKes(booking.total_client_kes)}
          </dd>
        </div>
      </dl>

      {hasVenueChefs && (
        <p className="text-sm text-muted-foreground">
          Venue chef pricing will be added to your final quote.
        </p>
      )}

      <section aria-labelledby="next-heading" className="flex flex-col gap-3">
        <h2 id="next-heading" className="font-heading text-xl font-bold">
          What happens next
        </h2>
        <ol className="flex flex-col gap-3 text-sm leading-relaxed">
          <li>1. We check the date with the venue and your crew.</li>
          <li>2. When the quote is ready, the date is held for 24 hours.</li>
          <li>
            3. You pay a 30% deposit in the app to keep the hold. Until live
            M-Pesa is switched on, that prompt is a simulated test payment and
            does not charge your phone. The other 70% is due on the day, outside
            the app.
          </li>
        </ol>
      </section>

      <Link
        href="/"
        className="flex h-13 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground"
      >
        Back to explore
      </Link>
    </main>
  );
}

function SummarySkeleton() {
  return (
    <div
      className="flex animate-pulse flex-col items-center gap-4 px-5 py-10"
      aria-hidden="true"
    >
      <div className="size-18 rounded-full bg-muted" />
      <div className="h-8 w-48 rounded-lg bg-muted" />
      <div className="h-40 w-full rounded-2xl bg-muted" />
    </div>
  );
}