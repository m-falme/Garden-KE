import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { z } from "zod";
import type { BookingStatus } from "@/lib/booking-status";
import { CLIENT_STATUS_COPY, PROGRESS_STEPS } from "@/lib/client-status";
import { categoryLabel, formatEventDate } from "@/lib/format";
import { formatKes } from "@/lib/pricing";
import { getBookingTracking } from "@/lib/queries/booking-tracking";

export const metadata: Metadata = {
  title: "Booking status",
  robots: { index: false },
};

type BookingPageProps = { params: Promise<{ id: string }> };
type Tracking = NonNullable<Awaited<ReturnType<typeof getBookingTracking>>>;
type TrackingAddon = Tracking["booking_addons"][number];

function addonValue(addon: TrackingAddon): string {
  if (addon.fulfillment_type === "platform_vendor") {
    return addon.vendors?.name ?? "Our crew";
  }
  if (addon.fulfillment_type === "venue_included") {
    return "Venue chefs";
  }
  return "Your own vendor";
}

export default function BookingStatusPage({ params }: BookingPageProps) {
  return (
    <Suspense fallback={<StatusSkeleton />}>
      <Status params={params} />
    </Suspense>
  );
}

async function Status({ params }: BookingPageProps) {
  const { id } = await params;

  if (!z.uuid().safeParse(id).success) {
    notFound();
  }

  const booking = await getBookingTracking(id);
  if (!booking) {
    notFound();
  }

  const copy = CLIENT_STATUS_COPY[booking.status];
  const isInquiry = booking.status === "inquiry";
  const hasVenueChefs = booking.booking_addons.some(
    (addon) => addon.fulfillment_type === "venue_included",
  );

  return (
    <main className="flex flex-col gap-6 px-5 pt-6">
      <div className="flex flex-col gap-2">
        <p className="flex h-9 w-fit items-center gap-2 rounded-full bg-secondary px-4 text-sm text-secondary-foreground">
          Reference
          <span className="font-semibold tracking-wide">
            {booking.reference_code}
          </span>
        </p>
        <h1 className="font-heading text-[27px] leading-tight font-bold tracking-tight">
          {copy.title}
        </h1>
        <p className="text-[15px] text-muted-foreground">{copy.message}</p>
      </div>

      {booking.status === "quoting" && booking.deposit_kes !== null && (
        <p className="rounded-2xl bg-secondary p-4 text-sm font-semibold text-secondary-foreground">
          Deposit to pay: {formatKes(booking.deposit_kes)}
        </p>
      )}

      {booking.status !== "cancelled" && <ProgressList status={booking.status} />}

      <dl className="rounded-2xl border bg-card px-4">
        <SummaryRow label="Space" value={booking.venues.title} />
        <SummaryRow label="Area" value={booking.venues.area} />
        <SummaryRow label="Date" value={formatEventDate(booking.event_date)} />
        <SummaryRow
          label="Guests"
          value={`${booking.guest_count} · ${booking.event_type}`}
        />
        {booking.booking_addons.map((addon) => (
          <SummaryRow
            key={addon.category}
            label={categoryLabel(addon.category)}
            value={addonValue(addon)}
          />
        ))}
        <div className="flex items-baseline justify-between gap-4 py-4">
          <dt className="text-sm text-muted-foreground">
            {isInquiry ? "Estimated total" : "Total"}
          </dt>
          <dd className="font-heading text-[22px] font-bold">
            {formatKes(booking.total_client_kes)}
          </dd>
        </div>
      </dl>

      {isInquiry && hasVenueChefs && (
        <p className="text-sm text-muted-foreground">
          Venue chef pricing will be added to your final quote.
        </p>
      )}

      <Link
        href="/bookings"
        className="flex h-12 items-center justify-center text-sm font-semibold text-primary"
      >
        Look up another booking
      </Link>
    </main>
  );
}

function ProgressList({ status }: { status: BookingStatus }) {
  const currentIndex = PROGRESS_STEPS.findIndex(
    (step) => step.status === status,
  );

  return (
    <ol aria-label="Booking progress" className="flex flex-col gap-3">
      {PROGRESS_STEPS.map((step, index) => {
        const isDone = index <= currentIndex;
        const isCurrent = index === currentIndex;

        return (
          <li
            key={step.status}
            aria-current={isCurrent ? "step" : undefined}
            className="flex items-center gap-3 text-sm"
          >
            <span
              className={`flex size-7 items-center justify-center rounded-full text-xs font-semibold ${
                isDone
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {isDone ? (
                <Check className="size-4" aria-hidden="true" />
              ) : (
                index + 1
              )}
            </span>
            <span
              className={
                isCurrent
                  ? "font-semibold"
                  : isDone
                    ? ""
                    : "text-muted-foreground"
              }
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b py-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}

function StatusSkeleton() {
  return (
    <div
      className="flex animate-pulse flex-col gap-4 px-5 pt-6"
      aria-hidden="true"
    >
      <div className="h-9 w-40 rounded-full bg-muted" />
      <div className="h-8 w-56 rounded-lg bg-muted" />
      <div className="h-40 w-full rounded-2xl bg-muted" />
    </div>
  );
}