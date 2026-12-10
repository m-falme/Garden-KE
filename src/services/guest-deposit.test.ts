import { describe, expect, it } from "vitest";
import { depositIdempotencyKey } from "@/services/deposit-ledger";
import {
  beginMpesaDeposit,
  type GuestDepositStore,
  type GuestPaymentRow,
} from "@/services/guest-deposit";
import type { PaymentProvider } from "@/services/payment.service";
import { customerFailureReason, guestPayPanel, guestStatusCopy } from "@/lib/guest-pay";

const bookingId = "11111111-1111-4111-8111-111111111111";

function memoryStore(seed: GuestPaymentRow[] = []): GuestDepositStore & {
  rows: GuestPaymentRow[];
} {
  const rows = seed.map((row) => ({ ...row }));
  return {
    rows,
    async list() {
      return rows.map((row) => ({ ...row }));
    },
    async read(id) {
      const row = rows.find((item) => item.id === id);
      return row ? { ...row } : null;
    },
    async insertPending(input) {
      const existing = rows.find((row) => row.idempotencyKey === input.idempotencyKey);
      if (existing) return { created: false, payment: { ...existing } };
      const payment: GuestPaymentRow = {
        id: `pay-${rows.length + 1}`,
        amountKes: input.amountKes,
        status: "pending",
        providerReference: null,
        idempotencyKey: input.idempotencyKey,
        provider: input.provider,
        updatedAtMs: 0,
      };
      rows.push(payment);
      return { created: true, payment: { ...payment } };
    },
    async claim(id, claimValue, nowMs) {
      const row = rows.find((item) => item.id === id);
      if (!row || row.providerReference !== null) return "taken";
      row.providerReference = claimValue;
      row.updatedAtMs = nowMs;
      return "claimed";
    },
    async save(id, patch, nowMs) {
      const row = rows.find((item) => item.id === id);
      if (!row) throw new Error("missing");
      row.status = patch.status;
      row.providerReference = patch.providerReference;
      row.updatedAtMs = nowMs;
    },
  };
}

function provider(initiates: { count: number }): PaymentProvider {
  return {
    name: "mpesa_daraja",
    async initiate() {
      initiates.count += 1;
      return {
        ok: true,
        status: "pending",
        providerReference: "ws_CO_10122026120000",
        raw: { checkoutRequestId: "ws_CO_saved" },
      };
    },
    async confirm() {
      return { ok: false, error: "not used" };
    },
  };
}

describe("beginMpesaDeposit", () => {
  it("stores one checkout id and a second call does not push again", async () => {
    const store = memoryStore();
    const initiates = { count: 0 };
    const input = {
      bookingId,
      phone: "0712345678",
      amountKes: 12600,
      reference: "GRD-101",
    };
    const first = await beginMpesaDeposit(store, provider(initiates), input, 1_000);
    const second = await beginMpesaDeposit(store, provider(initiates), input, 2_000);

    expect(first).toEqual({ ok: true, state: "awaiting_pin" });
    expect(second).toEqual({ ok: true, state: "awaiting_pin" });
    expect(initiates.count).toBe(1);
    expect(store.rows).toHaveLength(1);
    expect(store.rows[0]?.idempotencyKey).toBe(depositIdempotencyKey(bookingId, 1));
    expect(store.rows[0]?.providerReference).toMatch(/^ws_CO_/);
  });
});

describe("guest pay panel", () => {
  const base = {
    holdExpiresAt: "2026-12-11T12:00:00.000Z",
    depositKes: 12600,
    totalKes: 42000,
    phone: "+254712345678",
    payments: [] as const,
    now: new Date("2026-12-10T12:00:00.000Z"),
  };

  it("hides the pay button while payments are simulated", () => {
    expect(
      guestPayPanel({ ...base, mpesaEnabled: false, status: "quoting" }).show,
    ).toBe(false);
    expect(
      guestStatusCopy("deposit_paid", {
        mpesaEnabled: false,
        mpesaDeposit: false,
        refundRequired: false,
        refundReason: null,
      }).message,
    ).toMatch(/simulated/i);
  });

  it("shows the prompt, a failure, and a refund without calling them a test payment", () => {
    expect(guestPayPanel({ ...base, mpesaEnabled: true, status: "quoting" })).toMatchObject({
      show: true,
      phase: "ready",
      depositKes: 12600,
      balanceKes: 29400,
    });
    expect(
      guestPayPanel({
        ...base,
        mpesaEnabled: true,
        status: "quoting",
        payments: [
          {
            kind: "deposit",
            status: "pending",
            provider: "mpesa_daraja",
            provider_reference: "ws_CO_10122026120000",
            raw_response: null,
            created_at: "2026-12-10T11:00:00.000Z",
          },
        ],
      }),
    ).toMatchObject({ phase: "awaiting_pin" });
    expect(
      guestStatusCopy("quoting", {
        mpesaEnabled: true,
        mpesaDeposit: false,
        refundRequired: false,
        refundReason: null,
      }).message,
    ).toMatch(/M-Pesa/);
    expect(
      guestStatusCopy("deposit_paid", {
        mpesaEnabled: true,
        mpesaDeposit: true,
        refundRequired: false,
        refundReason: null,
      }).message,
    ).not.toMatch(/simulated|no M-Pesa charge/i);
    expect(
      guestStatusCopy("quoting", {
        mpesaEnabled: true,
        mpesaDeposit: false,
        refundRequired: false,
        refundReason: null,
        promptMode: "sandbox",
      }).message,
    ).toMatch(/Safaricom sends a test prompt/);
    expect(
      guestStatusCopy("quoting", {
        mpesaEnabled: true,
        mpesaDeposit: false,
        refundRequired: false,
        refundReason: null,
        promptMode: "sandbox",
      }).message,
    ).toMatch(/No real money moves/);
    expect(
      guestStatusCopy("deposit_paid", {
        mpesaEnabled: true,
        mpesaDeposit: true,
        refundRequired: false,
        refundReason: null,
        promptMode: "sandbox",
      }).message,
    ).not.toMatch(/simulated/i);
    expect(
      guestPayPanel({
        ...base,
        mpesaEnabled: true,
        status: "quoting",
        payments: [
          {
            kind: "deposit",
            status: "failed",
            provider: "mpesa_daraja",
            provider_reference: null,
            raw_response: { failureReason: "The M-Pesa request was cancelled." },
            created_at: "2026-12-10T11:00:00.000Z",
          },
        ],
      }),
    ).toMatchObject({
      phase: "failed",
      failureReason: "The M-Pesa request was cancelled.",
    });
    expect(
      guestPayPanel({
        ...base,
        mpesaEnabled: true,
        status: "quoting",
        payments: [
          {
            kind: "deposit",
            status: "failed",
            provider: "mpesa_daraja",
            provider_reference: null,
            raw_response: {
              resultCode: 1,
              failureReason: "M-Pesa declined the payment because the balance was too low.",
              resultDesc: "The balance is insufficient for the transaction.",
            },
            created_at: "2026-12-10T11:00:00.000Z",
          },
        ],
      }),
    ).toMatchObject({
      phase: "failed",
      failureReason: "Your M-Pesa payment didn't go through.",
    });
    expect(
      customerFailureReason({
        failureReason: "The M-Pesa prompt timed out before a PIN was entered.",
      }),
    ).toBe("The M-Pesa prompt timed out.");
    expect(
      customerFailureReason({
        failureReason: "M-Pesa rejected the PIN.",
      }),
    ).toBe("Your M-Pesa payment didn't go through.");
    expect(
      customerFailureReason({ resultCode: 2001, failureReason: "M-Pesa rejected the PIN." }),
    ).not.toMatch(/pin|balance/i);
  });
});
