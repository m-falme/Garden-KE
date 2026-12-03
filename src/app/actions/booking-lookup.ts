"use server";

import { bookingLookupSchema } from "@/lib/booking-lookup-schema";
import { createAdminClient } from "@/lib/supabase/admin";
import { findBookingId } from "@/services/booking-lookup.service";

export type LookupResult =
  | { ok: true; bookingId: string }
  | { ok: false; error: string };

export async function lookupBooking(input: unknown): Promise<LookupResult> {
  const parsed = bookingLookupSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        "Enter your reference (like GRD-101) and the phone number you booked with.",
    };
  }

  const bookingId = await findBookingId(
    createAdminClient(),
    parsed.data.referenceCode,
    parsed.data.phone,
  );
  if (!bookingId) {
    return {
      ok: false,
      error:
        "We could not find a booking with those details. Check the reference and phone number.",
    };
  }

  return { ok: true, bookingId };
}