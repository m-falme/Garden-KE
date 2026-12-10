import { DARAJA_QUERY_MIN_AGE_MS } from "@/lib/daraja/config";
import { isCheckoutRequestId, toDarajaParty } from "@/lib/daraja/phone";
import {
  planDepositAttempt,
  type DepositSnapshot,
  type DepositStatus,
} from "@/services/deposit-ledger";
import type { PaymentProvider } from "@/services/payment.service";

export const PUSH_CLAIM_PREFIX = "pushing:";

export function claimReference(idempotencyKey: string): string {
  return `${PUSH_CLAIM_PREFIX}${idempotencyKey}`;
}

export type GuestPaymentRow = {
  id: string;
  amountKes: number;
  status: DepositStatus;
  providerReference: string | null;
  idempotencyKey: string;
  provider: DepositSnapshot["provider"];
  updatedAtMs: number;
};

export interface GuestDepositStore {
  list(bookingId: string): Promise<GuestPaymentRow[]>;
  read(id: string): Promise<GuestPaymentRow | null>;
  insertPending(row: {
    bookingId: string;
    amountKes: number;
    idempotencyKey: string;
    provider: GuestPaymentRow["provider"];
  }): Promise<{ created: boolean; payment: GuestPaymentRow }>;
  claim(id: string, claimValue: string, nowMs: number): Promise<"claimed" | "taken">;
  save(
    id: string,
    patch: {
      status: DepositStatus;
      providerReference: string | null;
      raw: Record<string, unknown> | null;
    },
    nowMs: number,
  ): Promise<void>;
}

export type BeginDepositResult =
  | { ok: true; state: "awaiting_pin" | "succeeded" }
  | { ok: false; error: string };

export async function beginMpesaDeposit(
  store: GuestDepositStore,
  provider: PaymentProvider,
  input: {
    bookingId: string;
    phone: string;
    amountKes: number;
    reference: string;
  },
  nowMs: number,
): Promise<BeginDepositResult> {
  if (provider.name !== "mpesa_daraja") {
    return { ok: false, error: "M-Pesa payments are not turned on." };
  }
  const phone = toDarajaParty(input.phone);
  if (!phone) {
    return { ok: false, error: "Enter a Safaricom number, like 0712 345 678." };
  }
  if (!Number.isInteger(input.amountKes) || input.amountKes <= 0) {
    return { ok: false, error: "Deposit amount must be greater than zero." };
  }

  for (let pass = 0; pass < 3; pass += 1) {
    const rows = await store.list(input.bookingId);
    const plan = planDepositAttempt(rows, input.bookingId);
    if (plan.action === "complete") return { ok: true, state: "succeeded" };

    let payment: GuestPaymentRow;
    if (plan.action === "create") {
      const inserted = await store.insertPending({
        bookingId: input.bookingId,
        amountKes: input.amountKes,
        idempotencyKey: plan.idempotencyKey,
        provider: "mpesa_daraja",
      });
      if (!inserted.created) continue;
      payment = inserted.payment;
    } else {
      const pending = rows.find((row) => row.idempotencyKey === plan.idempotencyKey);
      if (!pending) continue;
      payment = pending;
    }

    if (isCheckoutRequestId(payment.providerReference)) {
      return { ok: true, state: "awaiting_pin" };
    }
    if (
      payment.providerReference?.startsWith(PUSH_CLAIM_PREFIX) &&
      nowMs - payment.updatedAtMs < DARAJA_QUERY_MIN_AGE_MS
    ) {
      return { ok: true, state: "awaiting_pin" };
    }

    const claim = await store.claim(
      payment.id,
      claimReference(payment.idempotencyKey),
      nowMs,
    );
    if (claim === "taken") {
      const again = await store.read(payment.id);
      if (!again) continue;
      if (
        isCheckoutRequestId(again.providerReference) ||
        (again.providerReference?.startsWith(PUSH_CLAIM_PREFIX) &&
          nowMs - again.updatedAtMs < DARAJA_QUERY_MIN_AGE_MS)
      ) {
        return { ok: true, state: "awaiting_pin" };
      }
      continue;
    }

    const initiated = await provider.initiate({
      idempotencyKey: payment.idempotencyKey,
      bookingId: input.bookingId,
      phone,
      amountKes: payment.amountKes,
      reference: input.reference,
      kind: "deposit",
    });
    if (!initiated.ok) {
      await store.save(
        payment.id,
        {
          status: "failed",
          providerReference: null,
          raw: initiated.raw ?? { failureReason: initiated.error },
        },
        nowMs,
      );
      return { ok: false, error: initiated.error };
    }
    if (initiated.status === "failed" || initiated.status === "cancelled") {
      await store.save(
        payment.id,
        {
          status: initiated.status,
          providerReference: initiated.providerReference,
          raw: initiated.raw,
        },
        nowMs,
      );
      return { ok: false, error: "M-Pesa did not start the payment." };
    }
    await store.save(
      payment.id,
      {
        status: "pending",
        providerReference: initiated.providerReference,
        raw: initiated.raw,
      },
      nowMs,
    );
    return {
      ok: true,
      state: initiated.status === "succeeded" ? "succeeded" : "awaiting_pin",
    };
  }

  return { ok: false, error: "The deposit could not be started. Try again." };
}
