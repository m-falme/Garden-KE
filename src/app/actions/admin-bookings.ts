"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { mpesaPaymentsEnabled } from "@/lib/daraja/config";
import { parseBookingStatus } from "@/lib/booking-status";
import { enforceRateLimit } from "@/lib/enforce-rate-limit";
import { RATE_LIMITS } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { recheckDarajaPayment } from "@/services/daraja-db";
import { advanceBooking, updateQuote } from "@/services/pipeline.service";

export type AdminActionResult =
  | { ok: true }
  | { ok: false; error: string };

const quoteSchema = z.object({
  bookingId: z.uuid(),
  totalClientKes: z.coerce.number().int().min(0).max(10_000_000),
  totalInternalCostKes: z.coerce.number().int().min(0).max(10_000_000),
});

export async function advanceBookingAction(
  bookingId: string,
  to: string,
): Promise<AdminActionResult> {
  await requireAdmin();

  const status = parseBookingStatus(to);
  if (!z.uuid().safeParse(bookingId).success || !status) {
    return { ok: false, error: "Invalid request." };
  }
  if (status === "deposit_paid" && mpesaPaymentsEnabled()) {
    return {
      ok: false,
      error: "The guest pays this deposit from their booking page.",
    };
  }

  const result = await advanceBooking(createAdminClient(), bookingId, status);
  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function updateQuoteAction(
  input: unknown,
): Promise<AdminActionResult> {
  await requireAdmin();

  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Enter whole-number amounts in KES." };
  }

  const result = await updateQuote(
    createAdminClient(),
    parsed.data.bookingId,
    parsed.data.totalClientKes,
    parsed.data.totalInternalCostKes,
  );
  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function markRefundPaidAction(
  paymentId: string,
): Promise<AdminActionResult> {
  await requireAdmin();
  if (!z.uuid().safeParse(paymentId).success) {
    return { ok: false, error: "Invalid request." };
  }

  const { data, error } = await createAdminClient()
    .from("payments")
    .update({ status: "refunded" })
    .eq("id", paymentId)
    .eq("kind", "refund")
    .eq("status", "refund_pending")
    .select("id");

  if (error) {
    throw new Error(`Failed to update refund: ${error.message}`);
  }
  if (data.length === 0) {
    return { ok: false, error: "This refund is not waiting to be marked paid." };
  }

  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function recheckMpesaAction(
  paymentId: string,
): Promise<{ ok: true; summary: string } | { ok: false; error: string }> {
  await requireAdmin();
  if (!z.uuid().safeParse(paymentId).success) {
    return { ok: false, error: "Invalid request." };
  }
  const limit = await enforceRateLimit(
    RATE_LIMITS.mpesaRecheck.scope,
    paymentId,
    RATE_LIMITS.mpesaRecheck,
  );
  if (!limit.ok) return { ok: false, error: limit.error };

  const result = await recheckDarajaPayment(createAdminClient(), paymentId);
  if (!result.ok) return result;
  revalidatePath("/admin", "layout");
  return { ok: true, summary: result.summary };
}