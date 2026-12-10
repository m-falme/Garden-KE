import type { SupabaseClient } from "@supabase/supabase-js";
import type { PaymentProvider } from "@/services/payment.service";
import type { Database, Json } from "@/types/database";

type Supabase = SupabaseClient<Database>;

export type DepositStatus = "pending" | "succeeded" | "failed" | "cancelled";

export type DepositSnapshot = {
  id: string;
  amountKes: number;
  status: DepositStatus;
  providerReference: string | null;
  idempotencyKey: string;
  provider: Database["public"]["Enums"]["payment_provider"];
};

export type DepositPlan =
  | { action: "complete"; idempotencyKey: string; providerReference: string | null }
  | { action: "resume"; idempotencyKey: string }
  | { action: "create"; idempotencyKey: string };

export function depositIdempotencyKey(bookingId: string, attempt: number): string {
  return `deposit:${bookingId}:${attempt}`;
}

export function refundIdempotencyKey(bookingId: string): string {
  return `refund:${bookingId}`;
}

/**
 * One succeeded deposit wins. Otherwise an in-flight pending row is resumed
 * on its existing key. A failed or cancelled row is not charged again; a new
 * attempt gets the next key. Calling this twice for the same rows never
 * returns two creates for one pending or succeeded payment.
 */
export function planDepositAttempt(
  deposits: readonly Pick<DepositSnapshot, "status" | "idempotencyKey" | "providerReference">[],
  bookingId: string,
): DepositPlan {
  const succeeded = deposits.find((row) => row.status === "succeeded");
  if (succeeded) {
    return {
      action: "complete",
      idempotencyKey: succeeded.idempotencyKey,
      providerReference: succeeded.providerReference,
    };
  }

  const pending = deposits.find((row) => row.status === "pending");
  if (pending) {
    return { action: "resume", idempotencyKey: pending.idempotencyKey };
  }

  return {
    action: "create",
    idempotencyKey: depositIdempotencyKey(bookingId, deposits.length + 1),
  };
}

export function canMarkRefundPaid(payment: { kind: string; status: string }): boolean {
  return payment.kind === "refund" && payment.status === "refund_pending";
}

export interface DepositStore {
  listDeposits(bookingId: string): Promise<DepositSnapshot[]>;
  insertPending(row: {
    bookingId: string;
    amountKes: number;
    idempotencyKey: string;
    provider: DepositSnapshot["provider"];
  }): Promise<{ created: boolean; payment: DepositSnapshot }>;
  saveResult(
    id: string,
    patch: {
      status: DepositStatus;
      providerReference: string | null;
      raw: Record<string, unknown> | null;
    },
  ): Promise<void>;
}

export type SettleDepositResult =
  | { ok: true; providerReference: string }
  | { ok: false; error: string };

export type SettleDepositInput = {
  bookingId: string;
  phone: string;
  amountKes: number;
  reference: string;
};

const PENDING_CONFIRM_MESSAGE =
  "The deposit is still pending. Check again shortly. It will not be charged twice.";

function asRecord(value: Record<string, unknown> | null): Json {
  return value as Json;
}

export async function settleDeposit(
  store: DepositStore,
  provider: PaymentProvider,
  input: SettleDepositInput,
): Promise<SettleDepositResult> {
  if (input.amountKes <= 0) {
    return { ok: false, error: "Deposit amount must be greater than zero." };
  }

  for (let pass = 0; pass < 3; pass += 1) {
    const rows = await store.listDeposits(input.bookingId);
    const plan = planDepositAttempt(rows, input.bookingId);

    if (plan.action === "complete") {
      return { ok: true, providerReference: plan.providerReference ?? "" };
    }

    let payment: DepositSnapshot;
    if (plan.action === "create") {
      const inserted = await store.insertPending({
        bookingId: input.bookingId,
        amountKes: input.amountKes,
        idempotencyKey: plan.idempotencyKey,
        provider: provider.name,
      });
      if (!inserted.created) continue;
      payment = inserted.payment;
    } else {
      const pending = rows.find((row) => row.idempotencyKey === plan.idempotencyKey);
      if (!pending) continue;
      payment = pending;
    }

    let reference = payment.providerReference;
    const needsInitiate = reference === null || reference.startsWith("claim:");
    if (needsInitiate) {
      const initiated = await provider.initiate({
        idempotencyKey: payment.idempotencyKey,
        bookingId: input.bookingId,
        phone: input.phone,
        amountKes: payment.amountKes,
        reference: input.reference,
        kind: "deposit",
      });
      if (!initiated.ok) {
        await store.saveResult(payment.id, {
          status: "failed",
          providerReference: reference,
          raw: initiated.raw ?? { error: initiated.error },
        });
        return { ok: false, error: initiated.error };
      }
      reference = initiated.providerReference;
      if (initiated.status === "succeeded") {
        await store.saveResult(payment.id, {
          status: "succeeded",
          providerReference: reference,
          raw: initiated.raw,
        });
        return { ok: true, providerReference: reference };
      }
      if (initiated.status === "failed" || initiated.status === "cancelled") {
        await store.saveResult(payment.id, {
          status: initiated.status,
          providerReference: reference,
          raw: initiated.raw,
        });
        return { ok: false, error: "The deposit was not completed." };
      }
      await store.saveResult(payment.id, {
        status: "pending",
        providerReference: reference,
        raw: initiated.raw,
      });
    }

    const confirmed = await provider.confirm({
      idempotencyKey: payment.idempotencyKey,
      bookingId: input.bookingId,
      providerReference: reference ?? "",
      kind: "deposit",
    });
    if (!confirmed.ok) {
      await store.saveResult(payment.id, {
        status: "failed",
        providerReference: reference,
        raw: confirmed.raw ?? { error: confirmed.error },
      });
      return { ok: false, error: confirmed.error };
    }
    if (confirmed.status === "pending") {
      await store.saveResult(payment.id, {
        status: "pending",
        providerReference: confirmed.providerReference,
        raw: confirmed.raw,
      });
      return { ok: false, error: PENDING_CONFIRM_MESSAGE };
    }
    if (confirmed.status !== "succeeded") {
      await store.saveResult(payment.id, {
        status: confirmed.status === "cancelled" ? "cancelled" : "failed",
        providerReference: confirmed.providerReference,
        raw: confirmed.raw,
      });
      return { ok: false, error: "The deposit was not completed." };
    }
    await store.saveResult(payment.id, {
      status: "succeeded",
      providerReference: confirmed.providerReference,
      raw: confirmed.raw,
    });
    return { ok: true, providerReference: confirmed.providerReference };
  }

  return { ok: false, error: "The deposit could not be recorded. Try again." };
}

type PaymentRow = Database["public"]["Tables"]["payments"]["Row"];

function toSnapshot(row: Pick<
  PaymentRow,
  "id" | "amount_kes" | "status" | "provider_reference" | "idempotency_key" | "provider"
>): DepositSnapshot | null {
  if (
    row.status !== "pending" &&
    row.status !== "succeeded" &&
    row.status !== "failed" &&
    row.status !== "cancelled"
  ) {
    return null;
  }
  return {
    id: row.id,
    amountKes: row.amount_kes,
    status: row.status,
    providerReference: row.provider_reference,
    idempotencyKey: row.idempotency_key,
    provider: row.provider,
  };
}

export function supabaseDepositStore(supabase: Supabase): DepositStore {
  return {
    async listDeposits(bookingId) {
      const { data, error } = await supabase
        .from("payments")
        .select("id, amount_kes, status, provider_reference, idempotency_key, provider, kind")
        .eq("booking_id", bookingId)
        .eq("kind", "deposit")
        .order("created_at", { ascending: true });
      if (error) {
        throw new Error(`Failed to load payments: ${error.message}`);
      }
      return data.flatMap((row) => {
        const snapshot = toSnapshot(row);
        return snapshot ? [snapshot] : [];
      });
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
        .select("id, amount_kes, status, provider_reference, idempotency_key, provider")
        .single();

      if (inserted.error?.code === "23505") {
        const existing = await supabase
          .from("payments")
          .select("id, amount_kes, status, provider_reference, idempotency_key, provider")
          .eq("idempotency_key", row.idempotencyKey)
          .single();
        if (existing.error) {
          throw new Error(`Failed to load payment: ${existing.error.message}`);
        }
        const snapshot = toSnapshot(existing.data);
        if (!snapshot) {
          throw new Error("Failed to load payment: unexpected status.");
        }
        return { created: false, payment: snapshot };
      }
      if (inserted.error) {
        throw new Error(`Failed to record payment: ${inserted.error.message}`);
      }
      const snapshot = toSnapshot(inserted.data);
      if (!snapshot) {
        throw new Error("Failed to record payment: unexpected status.");
      }
      return { created: true, payment: snapshot };
    },

    async saveResult(id, patch) {
      const { error } = await supabase
        .from("payments")
        .update({
          status: patch.status,
          provider_reference: patch.providerReference,
          raw_response: asRecord(patch.raw),
        })
        .eq("id", id);
      if (error) {
        throw new Error(`Failed to update payment: ${error.message}`);
      }
    },
  };
}
