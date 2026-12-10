import { describe, expect, it } from "vitest";
import {
  canMarkRefundPaid,
  depositIdempotencyKey,
  planDepositAttempt,
  settleDeposit,
  type DepositSnapshot,
  type DepositStore,
} from "@/services/deposit-ledger";
import {
  simulatedPaymentProvider,
  type PaymentProvider,
  type ProviderCallResult,
} from "@/services/payment.service";

const bookingId = "11111111-1111-4111-8111-111111111111";

function row(
  partial: Pick<DepositSnapshot, "status" | "idempotencyKey"> &
    Partial<DepositSnapshot>,
): DepositSnapshot {
  return {
    id: partial.idempotencyKey,
    amountKes: 12600,
    providerReference: null,
    provider: "simulated",
    ...partial,
  };
}

describe("planDepositAttempt", () => {
  it("creates the first deposit key when nothing exists", () => {
    expect(planDepositAttempt([], bookingId)).toEqual({
      action: "create",
      idempotencyKey: depositIdempotencyKey(bookingId, 1),
    });
  });

  it("resumes a pending row instead of inserting another", () => {
    const key = depositIdempotencyKey(bookingId, 1);
    expect(planDepositAttempt([row({ status: "pending", idempotencyKey: key })], bookingId)).toEqual({
      action: "resume",
      idempotencyKey: key,
    });
  });

  it("returns the succeeded payment and does not open a new attempt", () => {
    const key = depositIdempotencyKey(bookingId, 1);
    expect(
      planDepositAttempt(
        [
          row({ status: "failed", idempotencyKey: "older" }),
          row({
            status: "succeeded",
            idempotencyKey: key,
            providerReference: "SIM-GRD-101",
          }),
        ],
        bookingId,
      ),
    ).toEqual({
      action: "complete",
      idempotencyKey: key,
      providerReference: "SIM-GRD-101",
    });
  });

  it("uses a new key after a failed attempt so the failed key is not charged again", () => {
    expect(
      planDepositAttempt(
        [row({ status: "failed", idempotencyKey: depositIdempotencyKey(bookingId, 1) })],
        bookingId,
      ),
    ).toEqual({
      action: "create",
      idempotencyKey: depositIdempotencyKey(bookingId, 2),
    });
  });
});

describe("canMarkRefundPaid", () => {
  it("allows only a refund that is still owed", () => {
    expect(canMarkRefundPaid({ kind: "refund", status: "refund_pending" })).toBe(true);
    expect(canMarkRefundPaid({ kind: "refund", status: "refunded" })).toBe(false);
    expect(canMarkRefundPaid({ kind: "deposit", status: "succeeded" })).toBe(false);
    expect(canMarkRefundPaid({ kind: "deposit", status: "refund_pending" })).toBe(false);
  });
});

function memoryStore(seed: DepositSnapshot[] = []): DepositStore & { rows: DepositSnapshot[] } {
  const rows = seed.map((item) => ({ ...item }));
  return {
    rows,
    async listDeposits() {
      return rows.map((item) => ({ ...item }));
    },
    async insertPending(input) {
      const existing = rows.find((item) => item.idempotencyKey === input.idempotencyKey);
      if (existing) return { created: false, payment: { ...existing } };
      const payment: DepositSnapshot = {
        id: `pay-${rows.length + 1}`,
        amountKes: input.amountKes,
        status: "pending",
        providerReference: null,
        idempotencyKey: input.idempotencyKey,
        provider: input.provider,
      };
      rows.push(payment);
      return { created: true, payment: { ...payment } };
    },
    async saveResult(id, patch) {
      const payment = rows.find((item) => item.id === id);
      if (!payment) throw new Error("missing payment");
      payment.status = patch.status;
      payment.providerReference = patch.providerReference;
    },
  };
}

const input = {
  bookingId,
  phone: "+254712345678",
  amountKes: 12600,
  reference: "GRD-101",
};

describe("settleDeposit", () => {
  it("inserts one pending row, then records success, and a retry does not charge again", async () => {
    const store = memoryStore();
    let initiates = 0;
    let confirms = 0;
    const provider: PaymentProvider = {
      name: "simulated",
      async initiate(request) {
        initiates += 1;
        return simulatedPaymentProvider.initiate(request);
      },
      async confirm(request) {
        confirms += 1;
        return simulatedPaymentProvider.confirm(request);
      },
    };

    const first = await settleDeposit(store, provider, input);
    const second = await settleDeposit(store, provider, input);

    expect(first).toEqual({
      ok: true,
      providerReference: `SIM-GRD-101-${depositIdempotencyKey(bookingId, 1)}`,
    });
    expect(second).toEqual(first);
    expect(store.rows).toHaveLength(1);
    expect(store.rows[0]?.status).toBe("succeeded");
    expect(initiates).toBe(1);
    expect(confirms).toBe(1);
  });

  it("reuses a pending key and does not initiate twice when the first confirm is still pending", async () => {
    const store = memoryStore();
    let initiates = 0;
    let confirms = 0;
    const provider: PaymentProvider = {
      name: "simulated",
      async initiate(request) {
        initiates += 1;
        const result = await simulatedPaymentProvider.initiate(request);
        return result;
      },
      async confirm(request): Promise<ProviderCallResult> {
        confirms += 1;
        if (confirms === 1) {
          return {
            ok: true,
            status: "pending",
            providerReference: request.providerReference,
            raw: { simulated: true, step: "confirm" },
          };
        }
        return {
          ok: true,
          status: "succeeded",
          providerReference: request.providerReference,
          raw: { simulated: true, step: "confirm" },
        };
      },
    };

    const waiting = await settleDeposit(store, provider, input);
    const done = await settleDeposit(store, provider, input);

    expect(waiting.ok).toBe(false);
    expect(done.ok).toBe(true);
    expect(store.rows).toHaveLength(1);
    expect(store.rows[0]?.idempotencyKey).toBe(depositIdempotencyKey(bookingId, 1));
    expect(initiates).toBe(1);
    expect(confirms).toBe(2);
  });

  it("does not call the provider when a succeeded row already exists", async () => {
    const key = depositIdempotencyKey(bookingId, 1);
    const store = memoryStore([
      row({
        id: "pay-1",
        status: "succeeded",
        idempotencyKey: key,
        providerReference: "SIM-GRD-101-existing",
      }),
    ]);
    let calls = 0;
    const provider: PaymentProvider = {
      name: "simulated",
      async initiate() {
        calls += 1;
        return { ok: false, error: "should not initiate" };
      },
      async confirm() {
        calls += 1;
        return { ok: false, error: "should not confirm" };
      },
    };

    const result = await settleDeposit(store, provider, input);

    expect(result).toEqual({ ok: true, providerReference: "SIM-GRD-101-existing" });
    expect(calls).toBe(0);
    expect(store.rows).toHaveLength(1);
  });
});
