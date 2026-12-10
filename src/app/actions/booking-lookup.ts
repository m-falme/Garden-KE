"use server";

import { grantBookingAccess } from "@/lib/booking-access";
import { bookingLookupSchema } from "@/lib/booking-lookup-schema";
import { enforceIpRateLimit, enforceRateLimit } from "@/lib/enforce-rate-limit";
import { RATE_LIMITS } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { findBookingId } from "@/services/booking-lookup.service";

export type LookupResult =
  | { ok: true; bookingId: string }
  | { ok: false; error: string };

export async function lookupBooking(input: unknown): Promise<LookupResult> {
  const ipLimit = await enforceIpRateLimit(RATE_LIMITS.lookupIp);
  if (!ipLimit.ok) {
    return { ok: false, error: ipLimit.error };
  }

  const parsed = bookingLookupSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        "Enter your reference (like GRD-101) and the phone number you booked with.",
    };
  }

  const phoneLimit = await enforceRateLimit(
    RATE_LIMITS.lookupPhone.scope,
    parsed.data.phone,
    RATE_LIMITS.lookupPhone,
  );
  if (!phoneLimit.ok) {
    return { ok: false, error: phoneLimit.error };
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

  await grantBookingAccess(bookingId);
  return { ok: true, bookingId };
}