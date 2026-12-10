import type { SupabaseClient } from "@supabase/supabase-js";
import type { BookingStatus } from "@/lib/booking-status";
import { isBookableEventDate } from "@/lib/booking-policy";
import type { Database } from "@/types/database";

type Supabase = SupabaseClient<Database>;

// Paid holds. Must match the partial unique index
// bookings_one_hold_per_venue_date. A quoting row is an extra hold until
// hold_expires_at, which cannot live in an index predicate because it
// depends on the clock. isDateAvailable and venue_date_is_available both
// check that timestamp.
export const HOLDING_STATUSES = [
  "deposit_paid",
  "confirmed",
] as const satisfies readonly BookingStatus[];

export const DATE_TAKEN_MESSAGE =
  "This venue already has a paid booking on that date. Cancel this request or ask the client for another date.";

export const CLIENT_DATE_TAKEN_MESSAGE =
  "Sorry, that date is already booked at this venue. Please choose another date.";

export async function isDateAvailable(
  supabase: Supabase,
  venueId: string,
  eventDate: string,
  ignoreBookingId?: string,
): Promise<boolean> {
  if (!isBookableEventDate(eventDate)) return false;

  const now = new Date().toISOString();
  let paid = supabase
    .from("bookings")
    .select("id")
    .eq("venue_id", venueId)
    .eq("event_date", eventDate)
    .in("status", [...HOLDING_STATUSES])
    .limit(1);
  let quoted = supabase
    .from("bookings")
    .select("id")
    .eq("venue_id", venueId)
    .eq("event_date", eventDate)
    .eq("status", "quoting")
    .gt("hold_expires_at", now)
    .limit(1);

  if (ignoreBookingId) {
    paid = paid.neq("id", ignoreBookingId);
    quoted = quoted.neq("id", ignoreBookingId);
  }

  const [paidResult, quotedResult] = await Promise.all([paid, quoted]);
  if (paidResult.error) {
    throw new Error(`Failed to check availability: ${paidResult.error.message}`);
  }
  if (quotedResult.error) {
    throw new Error(`Failed to check availability: ${quotedResult.error.message}`);
  }
  return paidResult.data.length === 0 && quotedResult.data.length === 0;
}