import type { BookingStatus } from "@/lib/booking-status";

export const NAIROBI_TIME_ZONE = "Africa/Nairobi";

/**
 * Earliest event date is this many Africa/Nairobi calendar days after today.
 * 1 rejects past dates and same-day bookings, so the venue can quote and the
 * guest can pay the deposit before the event.
 *
 * The database copy is public.min_booking_lead_days() in
 * supabase/migrations/20261210183100_booking_integrity_and_ledger.sql.
 * Keep the two values equal.
 */
export const MIN_BOOKING_LEAD_DAYS = 1;

/**
 * How long a sent quote holds the venue date while the deposit is unpaid.
 * Stored on the booking as hold_expires_at. Availability and the hold
 * trigger read that timestamp, so a lapsed hold frees the date without a cron.
 */
export const QUOTE_HOLD_HOURS = 24;

/**
 * Cancelling this many Africa/Nairobi calendar days before the event, or
 * earlier, makes a paid deposit fully refundable. A later cancellation keeps it.
 */
export const DEPOSIT_REFUND_LEAD_DAYS = 7;

export const DATE_TOO_SOON_MESSAGE =
  "Choose a date after today. Same-day and past dates are not available.";

export const QUOTE_HOLD_EXPIRED_MESSAGE =
  "The 24-hour quote hold has expired, so the date is free again.";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function nairobiCalendarDate(instant: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: NAIROBI_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

function utcMidnight(isoDate: string): number {
  const match = ISO_DATE.exec(isoDate);
  if (!match) {
    throw new Error(`Invalid calendar date: ${isoDate}`);
  }
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function addCalendarDays(isoDate: string, days: number): string {
  return new Date(utcMidnight(isoDate) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Whole calendar days from `earlier` to `later`. Negative when `later` is first. */
export function calendarDaysBetween(earlier: string, later: string): number {
  return Math.round((utcMidnight(later) - utcMidnight(earlier)) / 86_400_000);
}

export function earliestBookableDate(now: Date = new Date()): string {
  return addCalendarDays(nairobiCalendarDate(now), MIN_BOOKING_LEAD_DAYS);
}

export function isBookableEventDate(eventDate: string, now: Date = new Date()): boolean {
  return eventDate >= earliestBookableDate(now);
}

export function quoteHoldExpiresAt(now: Date = new Date()): string {
  return new Date(now.getTime() + QUOTE_HOLD_HOURS * 60 * 60 * 1000).toISOString();
}

/** True only when a timestamp is set and is still strictly in the future. */
export function isQuoteHoldActive(
  holdExpiresAt: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!holdExpiresAt) return false;
  const expires = Date.parse(holdExpiresAt);
  return Number.isFinite(expires) && expires > now.getTime();
}

/**
 * A quoting row holds the date until hold_expires_at. A null timestamp is a
 * quote from before timed holds and does not block the date or payment.
 */
export function quoteHoldHasLapsed(
  holdExpiresAt: string | null | undefined,
  now: Date = new Date(),
): boolean {
  return Boolean(holdExpiresAt) && !isQuoteHoldActive(holdExpiresAt, now);
}

export function effectiveBookingStatus(
  status: BookingStatus,
  holdExpiresAt: string | null | undefined,
  now: Date = new Date(),
): BookingStatus {
  if (status === "quoting" && quoteHoldHasLapsed(holdExpiresAt, now)) {
    return "expired";
  }
  return status;
}

export type DepositRefundDecision = "refund_full" | "keep";

/**
 * Full refund when the Nairobi calendar date of the cancellation is
 * DEPOSIT_REFUND_LEAD_DAYS or more before the event date. The event date
 * itself is zero days before. Later than the cutoff, the deposit is kept.
 */
export function depositRefundDecision(
  eventDate: string,
  cancelledAt: Date,
): DepositRefundDecision {
  const daysBefore = calendarDaysBetween(nairobiCalendarDate(cancelledAt), eventDate);
  return daysBefore >= DEPOSIT_REFUND_LEAD_DAYS ? "refund_full" : "keep";
}

export function refundForCancellation(input: {
  fromStatus: BookingStatus;
  eventDate: string;
  cancelledAt: Date;
  succeededDepositKes: number | null;
}): { owed: boolean; amountKes: number } {
  const paid = input.succeededDepositKes ?? 0;
  const refundableStatus =
    input.fromStatus === "deposit_paid" || input.fromStatus === "confirmed";
  if (!refundableStatus || paid <= 0) {
    return { owed: false, amountKes: 0 };
  }
  if (depositRefundDecision(input.eventDate, input.cancelledAt) !== "refund_full") {
    return { owed: false, amountKes: 0 };
  }
  return { owed: true, amountKes: paid };
}
