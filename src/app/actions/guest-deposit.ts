"use server";

import { z } from "zod";
import { hasBookingAccess } from "@/lib/booking-access";
import { toDarajaParty } from "@/lib/daraja/phone";
import { enforceRateLimit } from "@/lib/enforce-rate-limit";
import { RATE_LIMITS } from "@/lib/rate-limit";
import {
  guestCanStartPayment,
  guestPayPanel,
  type GuestPayPhase,
} from "@/lib/guest-pay";
import { effectiveBookingStatus } from "@/lib/booking-policy";
import { getBookingTracking } from "@/lib/queries/booking-tracking";
import { createAdminClient } from "@/lib/supabase/admin";
import { expireLapsedQuoteHolds } from "@/services/quote-hold.service";
import { beginMpesaDeposit, type BeginDepositResult } from "@/services/guest-deposit";
import { supabaseGuestStore } from "@/services/daraja-db";
import { getPaymentProvider } from "@/services/payment-provider";

function guestSafe(error: string): string {
  if (error.startsWith("Daraja is not configured") || error.includes("DARAJA_")) {
    return "M-Pesa is not available right now. Please try again later.";
  }
  return error;
}

export async function payDepositAction(
  bookingId: string,
  phone: string,
): Promise<BeginDepositResult> {
  if (!z.uuid().safeParse(bookingId).success) {
    return { ok: false, error: "Invalid request." };
  }
  if (!(await hasBookingAccess(bookingId))) {
    return {
      ok: false,
      error: "Open this booking from your lookup link, then try again.",
    };
  }
  const party = toDarajaParty(phone);
  if (!party) {
    return { ok: false, error: "Enter a Safaricom number, like 0712 345 678." };
  }

  const supabase = createAdminClient();
  await expireLapsedQuoteHolds(supabase);
  const { data, error } = await supabase
    .from("bookings")
    .select("status, hold_expires_at, deposit_kes, reference_code")
    .eq("id", bookingId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load booking: ${error.message}`);
  if (!data) return { ok: false, error: "Booking not found." };

  const allowed = guestCanStartPayment({
    status: data.status,
    holdExpiresAt: data.hold_expires_at,
    depositKes: data.deposit_kes,
  });
  if (!allowed.ok) return allowed;

  const bookingLimit = await enforceRateLimit(
    RATE_LIMITS.payDepositBooking.scope,
    bookingId,
    RATE_LIMITS.payDepositBooking,
  );
  if (!bookingLimit.ok) return { ok: false, error: bookingLimit.error };
  const phoneLimit = await enforceRateLimit(
    RATE_LIMITS.payDepositPhone.scope,
    party,
    RATE_LIMITS.payDepositPhone,
  );
  if (!phoneLimit.ok) return { ok: false, error: phoneLimit.error };

  let provider;
  try {
    provider = getPaymentProvider();
  } catch {
    return { ok: false, error: "M-Pesa is not available right now. Please try again later." };
  }

  const result = await beginMpesaDeposit(
    supabaseGuestStore(supabase),
    provider,
    {
      bookingId,
      phone: party,
      amountKes: allowed.amountKes,
      reference: data.reference_code,
    },
    Date.now(),
  );
  if (!result.ok) return { ok: false, error: guestSafe(result.error) };
  return result;
}

export type PollDepositResult =
  | {
      ok: true;
      phase: GuestPayPhase | "hidden";
      failureReason: string | null;
      refundReason: string | null;
    }
  | { ok: false; error: string };

export async function pollDepositAction(bookingId: string): Promise<PollDepositResult> {
  if (!z.uuid().safeParse(bookingId).success) {
    return { ok: false, error: "Invalid request." };
  }
  if (!(await hasBookingAccess(bookingId))) {
    return {
      ok: false,
      error: "Open this booking from your lookup link, then try again.",
    };
  }
  const limit = await enforceRateLimit(
    RATE_LIMITS.payDepositPoll.scope,
    bookingId,
    RATE_LIMITS.payDepositPoll,
  );
  if (!limit.ok) return { ok: false, error: limit.error };

  const booking = await getBookingTracking(bookingId);
  if (!booking) return { ok: false, error: "Booking not found." };

  const panel = guestPayPanel({
    mpesaEnabled: true,
    status: effectiveBookingStatus(booking.status, booking.hold_expires_at),
    holdExpiresAt: booking.hold_expires_at,
    depositKes: booking.deposit_kes,
    totalKes: booking.total_client_kes,
    phone: booking.client_phone,
    payments: booking.payments,
  });
  if (!panel.show) {
    return { ok: true, phase: "hidden", failureReason: null, refundReason: null };
  }
  return {
    ok: true,
    phase: panel.phase,
    failureReason: panel.failureReason,
    refundReason: panel.refundReason,
  };
}
