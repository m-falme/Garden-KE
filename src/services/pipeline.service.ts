import type { SupabaseClient } from "@supabase/supabase-js";
import {
  STATUS_LABELS,
  canTransition,
  type BookingStatus,
} from "@/lib/booking-status";
import {
  DATE_TOO_SOON_MESSAGE,
  QUOTE_HOLD_EXPIRED_MESSAGE,
  QUOTE_HOLD_HOURS,
  isBookableEventDate,
  quoteHoldExpiresAt,
  quoteHoldHasLapsed,
  refundForCancellation,
} from "@/lib/booking-policy";
import { balanceDueOnTheDayKes, calculateDepositKes } from "@/lib/deposit";
import { formatKes } from "@/lib/pricing";
import {
  DATE_TAKEN_MESSAGE,
  isDateAvailable,
} from "@/services/availability.service";
import {
  dispatchMessages,
  type DispatchMessage,
} from "@/services/dispatch.service";
import {
  refundIdempotencyKey,
  settleDeposit,
  supabaseDepositStore,
} from "@/services/deposit-ledger";
import { expireLapsedQuoteHolds } from "@/services/quote-hold.service";
import { readPaymentProviderName } from "@/lib/daraja/config";
import {
  simulatedPaymentProvider,
  type PaymentProvider,
  type PaymentProviderName,
} from "@/services/payment.service";
import type { Database } from "@/types/database";

type Supabase = SupabaseClient<Database>;
type BookingUpdate = Database["public"]["Tables"]["bookings"]["Update"];

const UNIQUE_VIOLATION = "23505";

export type TransitionResult =
  | { ok: true; status: BookingStatus }
  | { ok: false; error: string };

export type PipelineContext = {
  referenceCode: string;
  clientName: string;
  clientPhone: string;
  venueTitle: string;
  venueOwnerPhone: string | null;
  vendorPhones: string[];
  eventDate: string;
  guestCount: number;
  totalKes: number;
  depositKes: number;
};

function withRecipients(
  context: PipelineContext,
  clientBody: string,
  venueBody: string,
  vendorBody: string,
): DispatchMessage[] {
  const messages: DispatchMessage[] = [
    { recipientType: "client", to: context.clientPhone, body: clientBody },
  ];
  if (context.venueOwnerPhone) {
    messages.push({
      recipientType: "venue_owner",
      to: context.venueOwnerPhone,
      body: venueBody,
    });
  }
  for (const phone of context.vendorPhones) {
    messages.push({ recipientType: "vendor", to: phone, body: vendorBody });
  }
  return messages;
}

export type PipelineNotice = {
  guestPaysWithMpesa?: boolean;
  depositProvider?: PaymentProviderName;
  receipt?: string | null;
};

export function buildPipelineMessages(
  to: BookingStatus,
  context: PipelineContext,
  notice: PipelineNotice = {},
): DispatchMessage[] {
  const ref = context.referenceCode;
  const name = context.clientName;
  const venue = context.venueTitle;
  const date = context.eventDate;

  switch (to) {
    case "inquiry":
      return [];
    case "quoting":
      return [
        {
          recipientType: "client",
          to: context.clientPhone,
          body: notice.guestPaysWithMpesa
            ? `Hi ${name}, your quote for ${ref} at ${venue} on ${date} is ${formatKes(context.totalKes)}. A deposit of ${formatKes(context.depositKes)} holds this date for ${QUOTE_HOLD_HOURS} hours. Pay it from your booking page with M-Pesa. The remaining ${formatKes(balanceDueOnTheDayKes(context.totalKes, context.depositKes))} is due on the day and is not collected in the app.`
            : `Hi ${name}, your quote for ${ref} at ${venue} on ${date} is ${formatKes(context.totalKes)}. A deposit of ${formatKes(context.depositKes)} holds this date for ${QUOTE_HOLD_HOURS} hours. The remaining ${formatKes(balanceDueOnTheDayKes(context.totalKes, context.depositKes))} is due on the day and is not collected in the app. We'll contact you to arrange the deposit.`,
        },
      ];
    case "deposit_paid":
      return [
        {
          recipientType: "client",
          to: context.clientPhone,
          body:
            notice.depositProvider === "mpesa_daraja"
              ? `Hi ${name}. We received your M-Pesa deposit of ${formatKes(context.depositKes)} for ${ref}${notice.receipt ? ` (receipt ${notice.receipt})` : ""}. The remaining ${formatKes(balanceDueOnTheDayKes(context.totalKes, context.depositKes))} is due on the day. We'll contact you to confirm.`
              : `Hi ${name}. A simulated test payment of ${formatKes(context.depositKes)} was recorded for ${ref}. No M-Pesa charge was made. The remaining ${formatKes(balanceDueOnTheDayKes(context.totalKes, context.depositKes))} is due on the day. We'll contact you to confirm.`,
        },
      ];
    case "confirmed":
      return withRecipients(
        context,
        `Great news ${name}, your booking ${ref} at ${venue} on ${date} is confirmed.`,
        `Booking ${ref} is confirmed: ${context.guestCount} guests on ${date}.`,
        `Job ${ref} is confirmed for ${date}, ${context.guestCount} guests.`,
      );
    case "expired":
      return [
        {
          recipientType: "client",
          to: context.clientPhone,
          body: `Hi ${name}, the ${QUOTE_HOLD_HOURS}-hour hold on ${ref} has ended because the deposit was not arranged. The date is free again.`,
        },
      ];
    case "cancelled":
      return withRecipients(
        context,
        `Hi ${name}, your request ${ref} has been cancelled. Contact us if this is a mistake.`,
        `Booking ${ref} on ${date} has been cancelled.`,
        `Job ${ref} on ${date} has been cancelled.`,
      );
  }
}

export async function advanceBooking(
  supabase: Supabase,
  bookingId: string,
  to: BookingStatus,
  payments: PaymentProvider = simulatedPaymentProvider,
  notes?: { receipt?: string | null },
): Promise<TransitionResult> {
  await expireLapsedQuoteHolds(supabase);

  const bookingResult = await supabase
    .from("bookings")
    .select(
      "id, status, venue_id, reference_code, client_name, client_phone, event_date, guest_count, total_client_kes, deposit_kes, hold_expires_at, venues(title, owner_private_phone), booking_addons(vendors(private_phone))",
    )
    .eq("id", bookingId)
    .maybeSingle();
  if (bookingResult.error) {
    throw new Error(`Failed to load booking: ${bookingResult.error.message}`);
  }
  const booking = bookingResult.data;
  if (!booking) {
    return { ok: false, error: "Booking not found." };
  }

  const from = booking.status;
  if (!canTransition(from, to)) {
    if (from === "expired") {
      return { ok: false, error: QUOTE_HOLD_EXPIRED_MESSAGE };
    }
    return {
      ok: false,
      error: `A ${STATUS_LABELS[from]} booking cannot move to ${STATUS_LABELS[to]}.`,
    };
  }

  if (
    (to === "quoting" || to === "deposit_paid") &&
    !isBookableEventDate(booking.event_date)
  ) {
    return { ok: false, error: DATE_TOO_SOON_MESSAGE };
  }

  if (to === "deposit_paid" && quoteHoldHasLapsed(booking.hold_expires_at)) {
    return { ok: false, error: QUOTE_HOLD_EXPIRED_MESSAGE };
  }

  if (to === "quoting" || to === "deposit_paid") {
    const available = await isDateAvailable(
      supabase,
      booking.venue_id,
      booking.event_date,
      bookingId,
    );
    if (!available) {
      return { ok: false, error: DATE_TAKEN_MESSAGE };
    }
  }

  let depositKes =
    booking.deposit_kes ?? calculateDepositKes(booking.total_client_kes);
  if (to === "quoting") {
    depositKes = calculateDepositKes(booking.total_client_kes);
  }

  if (to === "cancelled") {
    const paidDeposit = await supabase
      .from("payments")
      .select("amount_kes, provider")
      .eq("booking_id", bookingId)
      .eq("kind", "deposit")
      .eq("status", "succeeded")
      .limit(1)
      .maybeSingle();
    if (paidDeposit.error) {
      throw new Error(`Failed to load payments: ${paidDeposit.error.message}`);
    }
    const refund = refundForCancellation({
      fromStatus: from,
      eventDate: booking.event_date,
      cancelledAt: new Date(),
      succeededDepositKes: paidDeposit.data?.amount_kes ?? null,
    });
    const cancelled = await supabase.rpc("cancel_booking", {
      p_booking_id: bookingId,
      p_from_status: from,
      p_record_refund: refund.owed,
      p_refund_amount_kes: refund.owed ? refund.amountKes : 0,
      p_refund_idempotency_key: refundIdempotencyKey(bookingId),
      p_provider: paidDeposit.data?.provider ?? "simulated",
    });
    if (cancelled.error) {
      return statusWriteError(cancelled.error.message, cancelled.error.code);
    }
    if (cancelled.data !== true) {
      return {
        ok: false,
        error: "This booking was changed by someone else. Refresh and try again.",
      };
    }
    await notify(supabase, booking, to, depositKes, noticeFor(payments, notes));
    return { ok: true, status: to };
  }

  const updates: BookingUpdate = { status: to };
  if (to === "quoting") {
    updates.deposit_kes = depositKes;
    updates.hold_expires_at = quoteHoldExpiresAt();
  }
  if (to === "deposit_paid") {
    const payment = await settleDeposit(supabaseDepositStore(supabase), payments, {
      bookingId,
      phone: booking.client_phone,
      amountKes: depositKes,
      reference: booking.reference_code,
    });
    if (!payment.ok) {
      return { ok: false, error: payment.error };
    }
    updates.payment_reference = payment.providerReference;
  }

  const updateResult = await supabase
    .from("bookings")
    .update(updates)
    .eq("id", bookingId)
    .eq("status", from)
    .select("id");
  if (updateResult.error) {
    return statusWriteError(updateResult.error.message, updateResult.error.code);
  }
  if (updateResult.data.length === 0) {
    if (to === "deposit_paid") {
      const again = await supabase
        .from("bookings")
        .select("status")
        .eq("id", bookingId)
        .maybeSingle();
      if (again.data?.status === "deposit_paid") {
        return { ok: true, status: to };
      }
    }
    return {
      ok: false,
      error: "This booking was changed by someone else. Refresh and try again.",
    };
  }

  await notify(supabase, booking, to, depositKes, noticeFor(payments, notes));
  return { ok: true, status: to };
}

function noticeFor(
  payments: PaymentProvider,
  notes?: { receipt?: string | null },
): PipelineNotice {
  return {
    guestPaysWithMpesa: readPaymentProviderName() === "mpesa_daraja",
    depositProvider: payments.name,
    receipt: notes?.receipt ?? null,
  };
}

function statusWriteError(message: string, code: string | undefined): TransitionResult {
  if (code === UNIQUE_VIOLATION || message.includes("DATE_HELD")) {
    return { ok: false, error: DATE_TAKEN_MESSAGE };
  }
  if (
    code === "23514" ||
    message.includes("ILLEGAL_STATUS") ||
    message.includes("DEPOSIT_REQUIRED") ||
    message.includes("HOLD_REQUIRED")
  ) {
    return { ok: false, error: "That status change is not allowed." };
  }
  throw new Error(`Failed to update booking: ${message}`);
}

async function notify(
  supabase: Supabase,
  booking: {
    id: string;
    reference_code: string;
    client_name: string;
    client_phone: string;
    event_date: string;
    guest_count: number;
    total_client_kes: number;
    venues: { title: string; owner_private_phone: string | null };
    booking_addons: { vendors: { private_phone: string | null } | null }[];
  },
  to: BookingStatus,
  depositKes: number,
  notice: PipelineNotice,
): Promise<void> {
  const vendorPhones: string[] = [];
  for (const addon of booking.booking_addons) {
    if (addon.vendors?.private_phone) {
      vendorPhones.push(addon.vendors.private_phone);
    }
  }

  try {
    await dispatchMessages(
      supabase,
      booking.id,
      buildPipelineMessages(to, {
        referenceCode: booking.reference_code,
        clientName: booking.client_name,
        clientPhone: booking.client_phone,
        venueTitle: booking.venues.title,
        venueOwnerPhone: booking.venues.owner_private_phone,
        vendorPhones,
        eventDate: booking.event_date,
        guestCount: booking.guest_count,
        totalKes: booking.total_client_kes,
        depositKes,
      }, notice),
    );
  } catch (error) {
    console.error("Dispatch failed for booking", booking.reference_code, error);
  }
}

export type QuoteUpdateResult =
  | { ok: true }
  | { ok: false; error: string };

export async function updateQuote(
  supabase: Supabase,
  bookingId: string,
  totalClientKes: number,
  totalInternalCostKes: number,
): Promise<QuoteUpdateResult> {
  if (totalClientKes < totalInternalCostKes) {
    return {
      ok: false,
      error: "The client total cannot be lower than the internal cost.",
    };
  }

  const result = await supabase
    .from("bookings")
    .update({
      total_client_kes: totalClientKes,
      total_internal_cost_kes: totalInternalCostKes,
    })
    .eq("id", bookingId)
    .eq("status", "inquiry")
    .select("id");

  if (result.error) {
    throw new Error(`Failed to update quote: ${result.error.message}`);
  }
  if (result.data.length === 0) {
    return {
      ok: false,
      error: "The quote can only be changed while the booking is an inquiry.",
    };
  }

  return { ok: true };
}