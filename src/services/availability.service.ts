import type { SupabaseClient } from "@supabase/supabase-js";
import type { BookingStatus } from "@/lib/booking-status";
import type { Database } from "@/types/database";

type Supabase = SupabaseClient<Database>;

// Must match the "where status in (...)" part of the database index
// bookings_one_hold_per_venue_date and the status list inside
// public.venue_date_is_available.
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
  let query = supabase
    .from("bookings")
    .select("id")
    .eq("venue_id", venueId)
    .eq("event_date", eventDate)
    .in("status", HOLDING_STATUSES)
    .limit(1);

  if (ignoreBookingId) {
    query = query.neq("id", ignoreBookingId);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to check availability: ${error.message}`);
  }
  return data.length === 0;
}