"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { parseBookingStatus } from "@/lib/booking-status";
import { createAdminClient } from "@/lib/supabase/admin";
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