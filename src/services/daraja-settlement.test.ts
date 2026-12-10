import { describe, expect, it, vi } from "vitest";
import { DARAJA_ACK, handleDarajaCallback } from "@/services/daraja-callback";
import { isStaleDarajaPending, reconcileDarajaPayments } from "@/services/daraja-reconcile";
import {
  AMOUNT_MISMATCH_REASON,
  DATE_UNAVAILABLE_REASON,
  HOLD_EXPIRED_REASON,
  applyDarajaOutcome,
  decideDarajaSettlement,
  failureForCode,
  type DecideInput,
  type SettlementWriter,
} from "@/services/daraja-settlement";
import type { DarajaEvent } from "@/lib/daraja/payload";

const checkout = "ws_CO_10122026120000";

function event(overrides: Partial<DarajaEvent> = {}): DarajaEvent {
  return {
    checkoutRequestId: checkout,
    resultCode: 0,
    resultDesc: "ok",
    amountKes: 12600,
    receipt: "NLJ7RT61SV",
    merchantRequestId: "merch-1",
    payload: { Body: { note: "raw" } },
    source: "callback",
    ...overrides,
  };
}

function gate(overrides: Partial<DecideInput["booking"]> = {}): NonNullable<DecideInput["booking"]> {
  return {
    status: "quoting",
    holdLapsed: false,
    dateAvailable: true,
    ...overrides,
  };
}

function decideInput(overrides: Partial<DecideInput> = {}): DecideInput {
  return {
    paymentStatus: "pending",
    expectedAmountKes: 12600,
    existingReceipt: null,
    refundRequired: false,
    refundReason: null,
    booking: gate(),
    event: event(),
    ...overrides,
  };
}

function fakeWriter(): SettlementWriter & {
  calls: string[];
} {
  return {
    calls: [],
    async updateIfPending() {
      this.calls.push("update");
      return true;
    },
    async enrichReceipt() {
      this.calls.push("enrich");
    },
    async ensureRefund() {
      this.calls.push("refund");
    },
    async releaseQuote() {
      this.calls.push("release");
    },
    async confirmDeposit() {
      this.calls.push("confirm");
      return "ok";
    },
    async markRefundRequired() {
      this.calls.push("flag");
    },
  };
}

describe("Daraja settlement", () => {
  it("confirms a matching callback while the hold is live", async () => {
    const writer = fakeWriter();
    const decision = await applyDarajaOutcome(decideInput(), writer);
    expect(decision).toEqual({ type: "confirm" });
    expect(writer.calls).toEqual(["update", "confirm"]);
  });

  it("does not confirm or charge again when the callback is repeated", async () => {
    const writer = fakeWriter();
    const decision = await applyDarajaOutcome(
      decideInput({
        paymentStatus: "succeeded",
        existingReceipt: "NLJ7RT61SV",
        booking: gate({ status: "deposit_paid" }),
      }),
      writer,
    );
    expect(decision).toEqual({ type: "noop" });
    expect(writer.calls).toEqual([]);
  });

  it("fills a missing receipt without changing a settled payment", async () => {
    const writer = fakeWriter();
    const decision = await applyDarajaOutcome(
      decideInput({
        paymentStatus: "succeeded",
        booking: gate({ status: "deposit_paid" }),
      }),
      writer,
    );
    expect(decision).toEqual({ type: "enrich_receipt", receipt: "NLJ7RT61SV" });
    expect(writer.calls).toEqual(["enrich"]);
  });

  it("records a refund instead of confirming when the amount does not match", async () => {
    const writer = fakeWriter();
    const decision = await applyDarajaOutcome(
      decideInput({ event: event({ amountKes: 100 }) }),
      writer,
    );
    expect(decision).toEqual({ type: "refund", reason: AMOUNT_MISMATCH_REASON });
    expect(writer.calls).toEqual(["update", "refund", "release"]);
    expect(writer.calls).not.toContain("confirm");
  });

  it("records a refund when the hold has expired", async () => {
    const writer = fakeWriter();
    const decision = await applyDarajaOutcome(
      decideInput({ booking: gate({ holdLapsed: true }) }),
      writer,
    );
    expect(decision).toEqual({ type: "refund", reason: HOLD_EXPIRED_REASON });
    expect(writer.calls).not.toContain("confirm");
  });

  it("records a refund when the date is gone", async () => {
    const writer = fakeWriter();
    const decision = await applyDarajaOutcome(
      decideInput({ booking: gate({ dateAvailable: false }) }),
      writer,
    );
    expect(decision).toEqual({ type: "refund", reason: DATE_UNAVAILABLE_REASON });
  });

  it("keeps cancel and timeout distinct and hides account details from the customer", async () => {
    expect(decideDarajaSettlement(decideInput({ event: event({ resultCode: 1032, amountKes: null, receipt: null }) }))).toEqual({
      type: "fail",
      status: "cancelled",
      reason: "The M-Pesa request was cancelled.",
    });
    expect(failureForCode(1037)).toEqual({
      status: "failed",
      reason: "The M-Pesa prompt timed out.",
    });
    for (const code of [1, 1001, 1019, 2001, 9999]) {
      const failure = failureForCode(code);
      expect(failure.status).toBe("failed");
      expect(failure.reason).toBe("Your M-Pesa payment didn't go through.");
      expect(failure.reason).not.toMatch(/balance|pin|phone/i);
    }

    let stored: Record<string, unknown> | null = null;
    const writer = fakeWriter();
    writer.updateIfPending = async (patch) => {
      stored = patch.raw;
      return true;
    };
    const decision = await applyDarajaOutcome(
      decideInput({
        event: event({
          resultCode: 1,
          resultDesc: "The balance is insufficient for the transaction.",
          amountKes: null,
          receipt: null,
        }),
      }),
      writer,
    );
    expect(decision).toEqual({
      type: "fail",
      status: "failed",
      reason: "Your M-Pesa payment didn't go through.",
    });
    expect(stored).toMatchObject({
      resultCode: 1,
      failureReason: "Your M-Pesa payment didn't go through.",
    });
  });

  it("retries confirmation when the payment succeeded but the booking is still quoting", async () => {
    const writer = fakeWriter();
    await applyDarajaOutcome(
      decideInput({ paymentStatus: "succeeded", event: event({ amountKes: null }) }),
      writer,
    );
    expect(writer.calls).toEqual(["confirm"]);
  });

  it("does not write when the pending update lost the race", async () => {
    const writer = fakeWriter();
    writer.updateIfPending = async () => false;
    const decision = await applyDarajaOutcome(decideInput(), writer);
    expect(decision).toEqual({ type: "noop" });
    expect(writer.calls).toEqual([]);
  });
});

describe("Daraja callback handler", () => {
  const secret = "sandbox-secret-value";
  const payload = {
    Body: {
      stkCallback: {
        CheckoutRequestID: checkout,
        ResultCode: 0,
        ResultDesc: "ok",
        CallbackMetadata: {
          Item: [
            { Name: "Amount", Value: 12600 },
            { Name: "MpesaReceiptNumber", Value: "NLJ7RT61SV" },
          ],
        },
      },
    },
  };

  it("acknowledges every well-formed callback so the settlement layer can no-op duplicates", async () => {
    const apply = vi.fn(async () => {});
    const first = await handleDarajaCallback({
      providedSecret: secret,
      expectedSecret: secret,
      payload,
      rateLimited: false,
      apply,
    });
    const second = await handleDarajaCallback({
      providedSecret: secret,
      expectedSecret: secret,
      payload,
      rateLimited: false,
      apply,
    });
    expect(first).toEqual({ status: 200, body: DARAJA_ACK });
    expect(second.status).toBe(200);
    expect(apply).toHaveBeenCalledTimes(2);
  });

  it("does not apply a bad payload, a wrong secret, or a rate-limited call", async () => {
    const apply = vi.fn(async () => {});
    const bad = await handleDarajaCallback({
      providedSecret: secret,
      expectedSecret: secret,
      payload: { nope: true },
      rateLimited: false,
      apply,
    });
    const wrong = await handleDarajaCallback({
      providedSecret: "not-the-secret",
      expectedSecret: secret,
      payload,
      rateLimited: false,
      apply,
    });
    const limited = await handleDarajaCallback({
      providedSecret: secret,
      expectedSecret: secret,
      payload,
      rateLimited: true,
      apply,
    });
    expect(bad).toEqual({ status: 200, body: DARAJA_ACK });
    expect(wrong).toEqual({ status: 404, body: null });
    expect(limited.status).toBe(200);
    expect(apply).not.toHaveBeenCalled();
  });

  it("asks Safaricom to retry when settlement throws", async () => {
    const result = await handleDarajaCallback({
      providedSecret: secret,
      expectedSecret: secret,
      payload,
      rateLimited: false,
      apply: async () => {
        throw new Error("database unavailable");
      },
    });
    expect(result.status).toBe(500);
  });
});

describe("Daraja reconciliation", () => {
  it("queries only stale pending prompts and finishes an unpaid confirmation", async () => {
    const now = Date.parse("2026-12-10T12:00:00.000Z");
    expect(isStaleDarajaPending(now - 119_000, now)).toBe(false);
    expect(isStaleDarajaPending(now - 120_000, now)).toBe(true);

    const query = vi.fn(async (checkoutRequestId: string) => {
      if (checkoutRequestId.endsWith("cancel")) {
        return {
          pending: false as const,
          event: event({ checkoutRequestId, resultCode: 1032, amountKes: null, receipt: null }),
        };
      }
      return { pending: true as const };
    });
    const apply = vi.fn(async () => {});
    const result = await reconcileDarajaPayments({
      listStalePending: async () => [
        { paymentId: "pay-cancel", checkoutRequestId: `${checkout}cancel` },
        { paymentId: "pay-wait", checkoutRequestId: `${checkout}wait` },
      ],
      listUnfinished: async () => [
        { checkoutRequestId: checkout, event: event({ source: "query", amountKes: null }) },
      ],
      reserveQuery: async () => true,
      query,
      apply,
    });

    expect(query).toHaveBeenCalledTimes(2);
    expect(apply).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ queried: 2, applied: 2 });
  });
});
