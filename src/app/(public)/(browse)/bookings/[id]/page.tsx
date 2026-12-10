import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { hasBookingAccess } from "@/lib/booking-access";
import { Check } from "lucide-react";
import { z } from "zod";
import { StatusBadge } from "@/components/admin/status-badge";
import { DepositPayPanel } from "@/components/deposit-pay-panel";
import { DepositConsentLine } from "@/components/legal-consent";
import { SummaryRow } from "@/components/summary-row";
import { recordedCancellationCopy } from "@/lib/cancellation-copy";
import { effectiveBookingStatus } from "@/lib/booking-policy";
import type { BookingStatus } from "@/lib/booking-status";
import { PROGRESS_STEPS } from "@/lib/client-status";
import { mpesaPaymentsEnabled, paymentPromptMode } from "@/lib/daraja/config";
import {
  depositStepLabel,
  guestPayPanel,
  guestStatusCopy,
  readLedgerFacts,
} from "@/lib/guest-pay";
import { balanceDueOnTheDayKes } from "@/lib/deposit";
import {
  categoryLabel,
  clientAddonLabel,
  formatEventDate,
} from "@/lib/format";
import { formatKes } from "@/lib/pricing";
import { getBookingTracking } from "@/lib/queries/booking-tracking";

export const metadata: Metadata = {
  title: "Booking status",
  robots: { index: false, follow: false },
};

type BookingPageProps = { params: Promise<{ id: string }> };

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

  if (!(await hasBookingAccess(id))) {
    redirect("/bookings?notice=access");
  }

  const booking = await getBookingTracking(id);
  if (!booking) {
    notFound();
  }

  const status = effectiveBookingStatus(booking.status, booking.hold_expires_at);
  const mpesaEnabled = mpesaPaymentsEnabled();
  const promptMode = paymentPromptMode();
  const succeededDeposit = booking.payments.find(
    (payment) => payment.kind === "deposit" && payment.status === "succeeded",
  );
  const succeededFacts = readLedgerFacts(succeededDeposit?.raw_response);
  const panel = guestPayPanel({
    mpesaEnabled,
    status,
    holdExpiresAt: booking.hold_expires_at,
    depositKes: booking.deposit_kes,
    totalKes: booking.total_client_kes,
    phone: booking.client_phone,
    payments: booking.payments,
  });
  const copy = guestStatusCopy(status, {
    mpesaEnabled: mpesaEnabled && (status !== "quoting" || panel.show),
    mpesaDeposit: succeededDeposit?.provider === "mpesa_daraja",
    refundRequired: succeededFacts.refundRequired,
    refundReason: succeededFacts.refundReason,
    promptMode,
  });
  const isInquiry = status === "inquiry";
  const hasVenueChefs = booking.booking_addons.some(
    (addon) => addon.fulfillment_type === "venue_included",
  );

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pt-6 sm:px-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex h-9 w-fit items-center gap-2 rounded-full bg-secondary px-4 text-sm text-secondary-foreground">
            Reference
            <span className="font-semibold tracking-wide">
              {booking.reference_code}
            </span>
          </p>
          <StatusBadge
            status={status}
            label={
              status === "deposit_paid" && succeededDeposit?.provider === "mpesa_daraja"
                ? "Deposit paid"
                : undefined
            }
          />
        </div>
        <h1 className="font-heading text-title font-bold tracking-tight">
          {copy.title}
        </h1>
        <p className="text-[15px] leading-relaxed text-muted-foreground">{copy.message}</p>
      </div>

      {status === "cancelled" && (
        <p className="rounded-2xl bg-sand p-4 text-sm leading-relaxed">
          {recordedCancellationCopy({
            depositKes: succeededDeposit?.amount_kes ?? null,
            refundRecorded: booking.payments.some((payment) => payment.kind === "refund"),
          })}
        </p>
      )}

      {panel.show && (
        <DepositPayPanel
          bookingId={id}
          phase={panel.phase}
          depositKes={panel.depositKes}
          balanceKes={panel.balanceKes}
          holdExpiresAt={panel.holdExpiresAt}
          phone={booking.client_phone}
          failureReason={panel.failureReason}
          refundReason={panel.refundReason}
          sandbox={promptMode === "sandbox"}
        />
      )}

      {status === "quoting" && booking.deposit_kes !== null && !panel.show && (
        <div className="flex flex-col gap-3 rounded-2xl bg-secondary p-4 text-sm text-secondary-foreground">
          <p>
            <span className="font-semibold">
              Deposit to hold the date for 24 hours: {formatKes(booking.deposit_kes)}.
            </span>{" "}
            Due on the day:{" "}
            {formatKes(balanceDueOnTheDayKes(booking.total_client_kes, booking.deposit_kes))}
            . We&apos;ll contact you to arrange the deposit. Nothing is charged in
            the app.
          </p>
          <DepositConsentLine />
        </div>
      )}

      {status !== "cancelled" && status !== "expired" && (
        <ProgressList
          status={status}
          depositLabel={depositStepLabel(mpesaEnabled)}
        />
      )}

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
            value={clientAddonLabel(addon)}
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

function ProgressList({
  status,
  depositLabel,
}: {
  status: BookingStatus;
  depositLabel: string;
}) {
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
              {step.status === "deposit_paid" ? depositLabel : step.label}
            </span>
          </li>
        );
      })}
    </ol>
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