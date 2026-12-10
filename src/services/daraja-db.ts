import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DATE_TOO_SOON_MESSAGE,
  QUOTE_HOLD_EXPIRED_MESSAGE,
  quoteHoldHasLapsed,
} from "@/lib/booking-policy";
import {
  DARAJA_QUERY_INTERVAL_SECONDS,
  DARAJA_QUERY_MIN_AGE_MS,
  mpesaPaymentsEnabled,
} from "@/lib/daraja/config";
import { createDarajaClient, type DarajaClient } from "@/lib/daraja/client";
import { isCheckoutRequestId } from "@/lib/daraja/phone";
import type { DarajaEvent } from "@/lib/daraja/payload";
import { readLedgerFacts } from "@/lib/guest-pay";
import { DATE_TAKEN_MESSAGE, isDateAvailable } from "@/services/availability.service";
import {
  pendingDarajaPrompts,
  reconcileDailyPayments,
  reconcileDarajaPayments,
  reconcileViewedBooking,
} from "@/services/daraja-reconcile";
import { expireLapsedQuoteHolds } from "@/services/quote-hold.service";
import {
  applyDarajaOutcome,
  type ConfirmResult,
  type Decision,
  type PaymentPhase,
} from "@/services/daraja-settlement";
import { dispatchMessages } from "@/services/dispatch.service";
import {
  PUSH_CLAIM_PREFIX,
  type GuestDepositStore,
  type GuestPaymentRow,
} from "@/services/guest-deposit";
import { mpesaDarajaProvider } from "@/services/payment-provider";
import { advanceBooking } from "@/services/pipeline.service";
import type { Database, Json } from "@/types/database";

type Supabase = SupabaseClient<Database>;
type PaymentStatus = Database["public"]["Enums"]["payment_status"];

const REFUND_KEY_PREFIX = "refund:unconfirmed:";

function toJson(value: unknown): Json {
  return JSON.parse(JSON.stringify(value)) as Json;
}

function checkoutId(value: string | null): string | null {
  return value && isCheckoutRequestId(value) ? value : null;
}

function asPhase(status: string): PaymentPhase | null {
  if (
    status === "pending" ||
    status === "succeeded" ||
    status === "failed" ||
    status === "cancelled"
  ) {
    return status;
  }
  return null;
}

function rowUpdatedMs(value: string): number {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function supabaseGuestStore(supabase: Supabase): GuestDepositStore {
  function toRow(row: {
    id: string;
    amount_kes: number;
    status: PaymentStatus;
    provider_reference: string | null;
    idempotency_key: string;
    provider: GuestPaymentRow["provider"];
    updated_at: string;
  }): GuestPaymentRow | null {
    const status = asPhase(row.status);
    if (!status) return null;
    return {
      id: row.id,
      amountKes: row.amount_kes,
      status,
      providerReference: row.provider_reference,
      idempotencyKey: row.idempotency_key,
      provider: row.provider,
      updatedAtMs: rowUpdatedMs(row.updated_at),
    };
  }

  return {
    async list(bookingId) {
      const { data, error } = await supabase
        .from("payments")
        .select(
          "id, amount_kes, status, provider_reference, idempotency_key, provider, updated_at, kind",
        )
        .eq("booking_id", bookingId)
        .eq("kind", "deposit")
        .order("created_at", { ascending: true });
      if (error) throw new Error(`Failed to load payments: ${error.message}`);
      return data.flatMap((row) => {
        const mapped = toRow(row);
        return mapped ? [mapped] : [];
      });
    },

    async read(id) {
      const { data, error } = await supabase
        .from("payments")
        .select(
          "id, amount_kes, status, provider_reference, idempotency_key, provider, updated_at",
        )
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(`Failed to load payment: ${error.message}`);
      return data ? toRow(data) : null;
    },

    async insertPending(row) {
      const inserted = await supabase
        .from("payments")
        .insert({
          booking_id: row.bookingId,
          kind: "deposit",
          amount_kes: row.amountKes,
          status: "pending",
          provider: row.provider,
          idempotency_key: row.idempotencyKey,
        })
        .select(
          "id, amount_kes, status, provider_reference, idempotency_key, provider, updated_at",
        )
        .single();
      if (inserted.error?.code === "23505") {
        const existing = await supabase
          .from("payments")
          .select(
            "id, amount_kes, status, provider_reference, idempotency_key, provider, updated_at",
          )
          .eq("idempotency_key", row.idempotencyKey)
          .single();
        if (existing.error) {
          throw new Error(`Failed to load payment: ${existing.error.message}`);
        }
        const mapped = toRow(existing.data);
        if (!mapped) throw new Error("Failed to load payment: unexpected status.");
        return { created: false, payment: mapped };
      }
      if (inserted.error) {
        throw new Error(`Failed to record payment: ${inserted.error.message}`);
      }
      const mapped = toRow(inserted.data);
      if (!mapped) throw new Error("Failed to record payment: unexpected status.");
      return { created: true, payment: mapped };
    },

    async claim(id, claimValue, nowMs) {
      const fresh = await supabase
        .from("payments")
        .update({ provider_reference: claimValue })
        .eq("id", id)
        .eq("status", "pending")
        .is("provider_reference", null)
        .select("id");
      if (fresh.error) throw new Error(`Failed to update payment: ${fresh.error.message}`);
      if (fresh.data.length > 0) return "claimed";

      const current = await supabase
        .from("payments")
        .select("provider_reference, updated_at, status")
        .eq("id", id)
        .maybeSingle();
      if (current.error) throw new Error(`Failed to load payment: ${current.error.message}`);
      const reference = current.data?.provider_reference;
      const stale =
        current.data?.status === "pending" &&
        typeof reference === "string" &&
        reference.startsWith(PUSH_CLAIM_PREFIX) &&
        nowMs - rowUpdatedMs(current.data.updated_at) >= DARAJA_QUERY_MIN_AGE_MS;
      if (!stale || !reference) return "taken";

      const stolen = await supabase
        .from("payments")
        .update({ provider_reference: claimValue })
        .eq("id", id)
        .eq("status", "pending")
        .eq("provider_reference", reference)
        .select("id");
      if (stolen.error) throw new Error(`Failed to update payment: ${stolen.error.message}`);
      return stolen.data.length > 0 ? "claimed" : "taken";
    },

    async save(id, patch) {
      const { error } = await supabase
        .from("payments")
        .update({
          status: patch.status,
          provider_reference: patch.providerReference,
          raw_response: patch.raw ? toJson(patch.raw) : null,
        })
        .eq("id", id);
      if (error) throw new Error(`Failed to update payment: ${error.message}`);
    },
  };
}

type LoadedPayment = {
  id: string;
  bookingId: string;
  amountKes: number;
  status: PaymentPhase;
  providerReference: string | null;
  raw: Json | null;
  createdAtMs: number;
};

async function findByCheckout(
  supabase: Supabase,
  checkoutRequestId: string,
): Promise<LoadedPayment | null> {
  const { data, error } = await supabase
    .from("payments")
    .select(
      "id, booking_id, amount_kes, status, provider_reference, raw_response, created_at, provider, kind",
    )
    .eq("provider", "mpesa_daraja")
    .eq("kind", "deposit")
    .eq("provider_reference", checkoutRequestId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load payment: ${error.message}`);
  if (!data) return null;
  const status = asPhase(data.status);
  if (!status) return null;
  return {
    id: data.id,
    bookingId: data.booking_id,
    amountKes: data.amount_kes,
    status,
    providerReference: data.provider_reference,
    raw: data.raw_response,
    createdAtMs: rowUpdatedMs(data.created_at),
  };
}

function writerFor(
  supabase: Supabase,
  payment: LoadedPayment,
  booking: {
    id: string;
    reference_code: string;
    client_name: string;
    client_phone: string;
  } | null,
): Parameters<typeof applyDarajaOutcome>[1] {
  return {
    async updateIfPending(patch) {
      const { data, error } = await supabase
        .from("payments")
        .update({
          status: patch.status,
          raw_response: toJson(patch.raw),
        })
        .eq("id", payment.id)
        .eq("status", "pending")
        .select("id");
      if (error) throw new Error(`Failed to update payment: ${error.message}`);
      return data.length > 0;
    },
    async enrichReceipt(receipt, raw) {
      const { error } = await supabase
        .from("payments")
        .update({ raw_response: toJson({ ...raw, receipt }) })
        .eq("id", payment.id);
      if (error) throw new Error(`Failed to update payment: ${error.message}`);
      const current = await supabase
        .from("bookings")
        .select("payment_reference")
        .eq("id", payment.bookingId)
        .maybeSingle();
      if (current.error) throw new Error(`Failed to load booking: ${current.error.message}`);
      const reference = current.data?.payment_reference;
      if (!reference || isCheckoutRequestId(reference)) {
        const updated = await supabase
          .from("bookings")
          .update({ payment_reference: receipt })
          .eq("id", payment.bookingId);
        if (updated.error) {
          throw new Error(`Failed to update booking: ${updated.error.message}`);
        }
      }
    },
    async ensureRefund(amountKes) {
      const { error } = await supabase.from("payments").insert({
        booking_id: payment.bookingId,
        kind: "refund",
        amount_kes: amountKes,
        status: "refund_pending",
        provider: "mpesa_daraja",
        idempotency_key: `${REFUND_KEY_PREFIX}${payment.bookingId}`,
      });
      if (error && error.code !== "23505") {
        throw new Error(`Failed to record refund: ${error.message}`);
      }
    },
    async releaseQuote() {
      if (!booking) return;
      const { data, error } = await supabase
        .from("bookings")
        .update({ status: "expired" })
        .eq("id", booking.id)
        .eq("status", "quoting")
        .select("id");
      if (error) throw new Error(`Failed to update booking: ${error.message}`);
      if (data.length === 0) return;
      try {
        await dispatchMessages(supabase, booking.id, [
          {
            recipientType: "client",
            to: booking.client_phone,
            body: `Hi ${booking.client_name}. We received an M-Pesa payment for ${booking.reference_code}, but the date was not confirmed. A refund is owed and is not sent from the app.`,
          },
        ]);
      } catch (dispatchError) {
        console.error(
          "Dispatch failed for booking",
          booking.reference_code,
          dispatchError instanceof Error ? dispatchError.message : "unknown",
        );
      }
    },
    async confirmDeposit(reference): Promise<ConfirmResult> {
      const receipt = isCheckoutRequestId(reference) ? null : reference;
      const result = await advanceBooking(
        supabase,
        payment.bookingId,
        "deposit_paid",
        mpesaDarajaProvider,
        { receipt },
      );
      if (result.ok) {
        if (receipt) await writeReceipt(supabase, payment.bookingId, receipt);
        return "ok";
      }
      if (result.error === QUOTE_HOLD_EXPIRED_MESSAGE) return "hold_expired";
      if (result.error === DATE_TAKEN_MESSAGE || result.error === DATE_TOO_SOON_MESSAGE) {
        return "date_taken";
      }
      const again = await supabase
        .from("bookings")
        .select("status")
        .eq("id", payment.bookingId)
        .maybeSingle();
      if (again.error) throw new Error(`Failed to load booking: ${again.error.message}`);
      if (again.data?.status === "deposit_paid" || again.data?.status === "confirmed") {
        if (receipt) await writeReceipt(supabase, payment.bookingId, receipt);
        return "ok";
      }
      if (again.data?.status === "expired") return "hold_expired";
      if (again.data?.status === "quoting") return "rejected";
      return "date_taken";
    },
    async markRefundRequired(_reason, raw) {
      const { error } = await supabase
        .from("payments")
        .update({ raw_response: toJson(raw) })
        .eq("id", payment.id)
        .eq("status", "succeeded");
      if (error) throw new Error(`Failed to update payment: ${error.message}`);
    },
  };
}

async function writeReceipt(
  supabase: Supabase,
  bookingId: string,
  receipt: string,
): Promise<void> {
  const { error } = await supabase
    .from("bookings")
    .update({ payment_reference: receipt })
    .eq("id", bookingId);
  if (error) throw new Error(`Failed to update booking: ${error.message}`);
}

async function bookingGate(supabase: Supabase, bookingId: string, now: Date) {
  const { data, error } = await supabase
    .from("bookings")
    .select("id, status, hold_expires_at, event_date, venue_id, reference_code, client_name, client_phone")
    .eq("id", bookingId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load booking: ${error.message}`);
  if (!data) return null;
  const dateAvailable = await isDateAvailable(
    supabase,
    data.venue_id,
    data.event_date,
    data.id,
  );
  return {
    booking: data,
    gate: {
      status: data.status,
      holdLapsed: quoteHoldHasLapsed(data.hold_expires_at, now),
      dateAvailable,
    },
  };
}

export async function settleDarajaEvent(
  supabase: Supabase,
  event: DarajaEvent,
  now: Date = new Date(),
): Promise<Decision | { type: "missing" }> {
  const payment = await findByCheckout(supabase, event.checkoutRequestId);
  if (!payment) return { type: "missing" };
  const loaded = await bookingGate(supabase, payment.bookingId, now);
  const facts = readLedgerFacts(payment.raw);
  return applyDarajaOutcome(
    {
      paymentStatus: payment.status,
      expectedAmountKes: payment.amountKes,
      existingReceipt: facts.receipt,
      refundRequired: facts.refundRequired,
      refundReason: facts.refundReason,
      booking: loaded?.gate ?? null,
      event,
    },
    writerFor(supabase, payment, loaded?.booking ?? null),
  );
}

function eventFromStored(
  checkoutRequestId: string,
  raw: Json | null,
): DarajaEvent {
  const facts = readLedgerFacts(raw);
  const record =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, Json | undefined>)
      : {};
  const resultCode =
    typeof record.resultCode === "number" && Number.isInteger(record.resultCode)
      ? record.resultCode
      : 0;
  return {
    checkoutRequestId,
    resultCode,
    resultDesc: typeof record.resultDesc === "string" ? record.resultDesc : "",
    amountKes: typeof record.amountKes === "number" ? record.amountKes : null,
    receipt: facts.receipt,
    merchantRequestId:
      typeof record.merchantRequestId === "string" ? record.merchantRequestId : null,
    payload: record.payload ?? {},
    source: "query",
  };
}

async function releaseStaleClaims(
  supabase: Supabase,
  now: Date,
  bookingId?: string,
): Promise<void> {
  const cutoff = new Date(now.getTime() - DARAJA_QUERY_MIN_AGE_MS).toISOString();
  let query = supabase
    .from("payments")
    .update({
      status: "failed",
      raw_response: toJson({
        source: "claim_timeout",
        failureReason: "The M-Pesa prompt did not start. You can try again.",
        refundRequired: false,
      }),
    })
    .eq("provider", "mpesa_daraja")
    .eq("kind", "deposit")
    .eq("status", "pending")
    .like("provider_reference", `${PUSH_CLAIM_PREFIX}%`)
    .lt("updated_at", cutoff);
  if (bookingId) query = query.eq("booking_id", bookingId);
  const { error } = await query;
  if (error) throw new Error(`Failed to update payment: ${error.message}`);
}

export async function reconcileDarajaDeposits(
  supabase: Supabase,
  options: { bookingId?: string; now?: Date } = {},
): Promise<{ queried: number; applied: number }> {
  const now = options.now ?? new Date();
  await releaseStaleClaims(supabase, now, options.bookingId);
  if (!mpesaPaymentsEnabled()) return { queried: 0, applied: 0 };

  let client: DarajaClient | null = null;
  const result = await reconcileDarajaPayments({
    listUnfinished: async () => {
      let query = supabase
        .from("payments")
        .select("provider_reference, raw_response, bookings!inner(status)")
        .eq("provider", "mpesa_daraja")
        .eq("kind", "deposit")
        .eq("status", "succeeded")
        .eq("bookings.status", "quoting")
        .limit(25);
      if (options.bookingId) query = query.eq("booking_id", options.bookingId);
      const { data, error } = await query;
      if (error) throw new Error(`Failed to load payments: ${error.message}`);
      return data.flatMap((row) => {
        const reference = checkoutId(row.provider_reference);
        if (!reference) return [];
        return [
          {
            checkoutRequestId: reference,
            event: eventFromStored(reference, row.raw_response),
          },
        ];
      });
    },
    listStalePending: async () => {
      const cutoff = new Date(now.getTime() - DARAJA_QUERY_MIN_AGE_MS).toISOString();
      let query = supabase
        .from("payments")
        .select("id, booking_id, provider_reference, created_at")
        .eq("provider", "mpesa_daraja")
        .eq("kind", "deposit")
        .eq("status", "pending")
        .lt("created_at", cutoff)
        .order("created_at", { ascending: true })
        .limit(25);
      if (options.bookingId) query = query.eq("booking_id", options.bookingId);
      const { data, error } = await query;
      if (error) throw new Error(`Failed to load payments: ${error.message}`);
      return pendingDarajaPrompts(
        data.map((row) => ({
          bookingId: row.booking_id,
          paymentId: row.id,
          checkoutRequestId: row.provider_reference,
          createdAtMs: rowUpdatedMs(row.created_at),
        })),
        now.getTime(),
        options.bookingId,
      );
    },
    reserveQuery: async (paymentId) => {
      const { data, error } = await supabase.rpc("claim_daraja_query", {
        p_payment_id: paymentId,
        p_min_interval_seconds: DARAJA_QUERY_INTERVAL_SECONDS,
      });
      if (error || typeof data !== "boolean") {
        throw new Error(
          `Daraja query throttle unavailable${error ? `: ${error.message}` : ""}`,
        );
      }
      return data;
    },
    query: async (checkoutRequestId) => {
      client ??= createDarajaClient();
      const queried = await client.stkQuery(checkoutRequestId);
      if (!queried.ok) return { error: queried.error };
      if (queried.pending) return { pending: true };
      return {
        pending: false,
        event: {
          checkoutRequestId,
          resultCode: queried.resultCode,
          resultDesc: queried.resultDesc,
          amountKes: null,
          receipt: null,
          merchantRequestId: null,
          payload: queried.raw,
          source: "query",
        },
      };
    },
    apply: async (event) => {
      await settleDarajaEvent(supabase, event, now);
    },
  });
  return result;
}

export async function reconcileOpportunistically(
  supabase: Supabase,
  bookingId: string,
): Promise<void> {
  await reconcileViewedBooking({
    bookingId,
    expireHolds: () => expireLapsedQuoteHolds(supabase),
    reconcileBooking: (id) => reconcileDarajaDeposits(supabase, { bookingId: id }),
  });
}

export async function reconcileDailySweep(
  supabase: Supabase,
): Promise<{ queried: number; applied: number }> {
  return reconcileDailyPayments({
    expireHolds: () => expireLapsedQuoteHolds(supabase),
    reconcilePending: () => reconcileDarajaDeposits(supabase),
  });
}

export async function recheckDarajaPayment(
  supabase: Supabase,
  paymentId: string,
): Promise<{ ok: true; summary: string } | { ok: false; error: string }> {
  const { data, error } = await supabase
    .from("payments")
    .select("id, provider, kind, status, provider_reference")
    .eq("id", paymentId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load payment: ${error.message}`);
  if (!data || data.provider !== "mpesa_daraja" || data.kind !== "deposit") {
    return { ok: false, error: "This is not an M-Pesa deposit." };
  }
  const reference = checkoutId(data.provider_reference);
  if (!reference) {
    return { ok: false, error: "This payment has no M-Pesa request to check." };
  }
  if (data.status !== "pending") {
    return { ok: false, error: `This payment is already ${data.status.replaceAll("_", " ")}.` };
  }

  const queried = await createDarajaClient().stkQuery(reference);
  if (!queried.ok) return { ok: false, error: queried.error };
  if (queried.pending) return { ok: true, summary: "M-Pesa is still waiting for the PIN." };

  const decision = await settleDarajaEvent(supabase, {
    checkoutRequestId: reference,
    resultCode: queried.resultCode,
    resultDesc: queried.resultDesc,
    amountKes: null,
    receipt: null,
    merchantRequestId: null,
    payload: queried.raw,
    source: "query",
  });
  if (decision.type === "confirm") return { ok: true, summary: "M-Pesa recorded the deposit." };
  if (decision.type === "refund" || decision.type === "finish_refund") {
    return {
      ok: true,
      summary: "M-Pesa took the payment, but the date was not confirmed. A refund is owed.",
    };
  }
  if (decision.type === "fail") {
    return {
      ok: true,
      summary: `${decision.reason} M-Pesa result code ${queried.resultCode}.`,
    };
  }
  return { ok: true, summary: "This payment is already settled." };
}
