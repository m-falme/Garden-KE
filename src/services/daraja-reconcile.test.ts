import { describe, expect, it, vi } from "vitest";
import { DARAJA_QUERY_INTERVAL_SECONDS } from "@/lib/daraja/config";
import type { DarajaEvent } from "@/lib/daraja/payload";
import {
  pendingDarajaPrompts,
  reconcileDailyPayments,
  reconcileDarajaPayments,
  reconcileViewedBooking,
  type DarajaPromptRow,
} from "@/services/daraja-reconcile";

const NOW = Date.parse("2026-12-10T12:00:00.000Z");
const CHECKOUT_A = "ws_CO_10122026120000";
const CHECKOUT_B = "ws_CO_10122026120001";

function prompt(overrides: Partial<DarajaPromptRow> = {}): DarajaPromptRow {
  return {
    bookingId: "booking-a",
    paymentId: "pay-a",
    checkoutRequestId: CHECKOUT_A,
    createdAtMs: NOW - 180_000,
    ...overrides,
  };
}

function event(checkoutRequestId: string): DarajaEvent {
  return {
    checkoutRequestId,
    resultCode: 0,
    resultDesc: "ok",
    amountKes: null,
    receipt: null,
    merchantRequestId: null,
    payload: {},
    source: "query",
  };
}

describe("Daraja query throttle", () => {
  it("keeps the gap inside 20 to 30 seconds", () => {
    expect(DARAJA_QUERY_INTERVAL_SECONDS).toBeGreaterThanOrEqual(20);
    expect(DARAJA_QUERY_INTERVAL_SECONDS).toBeLessThanOrEqual(30);
  });

  it("queries a payment only after its claim is granted", async () => {
    const query = vi.fn(async () => ({ pending: true as const }));
    const apply = vi.fn(async () => {});
    const reserveQuery = vi.fn(async (paymentId: string) => paymentId === "pay-due");

    const result = await reconcileDarajaPayments({
      listStalePending: async () => [
        { paymentId: "pay-recent", checkoutRequestId: CHECKOUT_A },
        { paymentId: "pay-due", checkoutRequestId: CHECKOUT_B },
      ],
      listUnfinished: async () => [],
      reserveQuery,
      query,
      apply,
    });

    expect(reserveQuery).toHaveBeenCalledTimes(2);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(CHECKOUT_B);
    expect(apply).not.toHaveBeenCalled();
    expect(result).toEqual({ queried: 1, applied: 0 });
  });

  it("still applies a stored result when the live query is throttled", async () => {
    const query = vi.fn(async () => ({ pending: true as const }));
    const apply = vi.fn(async () => {});

    const result = await reconcileDarajaPayments({
      listStalePending: async () => [
        { paymentId: "pay-recent", checkoutRequestId: CHECKOUT_A },
      ],
      listUnfinished: async () => [
        { checkoutRequestId: CHECKOUT_B, event: event(CHECKOUT_B) },
      ],
      reserveQuery: async () => false,
      query,
      apply,
    });

    expect(query).not.toHaveBeenCalled();
    expect(apply).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ queried: 0, applied: 1 });
  });
});

describe("reconcile on view", () => {
  const rows = [
    prompt(),
    prompt({
      bookingId: "booking-b",
      paymentId: "pay-b",
      checkoutRequestId: CHECKOUT_B,
    }),
    prompt({
      paymentId: "pay-claim",
      checkoutRequestId: "pushing:still-starting",
    }),
    prompt({
      paymentId: "pay-fresh",
      checkoutRequestId: "ws_CO_10122026120002",
      createdAtMs: NOW - 30_000,
    }),
  ];

  it("asks about one booking's stale STK prompt and ignores the others", () => {
    expect(pendingDarajaPrompts(rows, NOW, "booking-a")).toEqual([
      { paymentId: "pay-a", checkoutRequestId: CHECKOUT_A },
    ]);
    expect(pendingDarajaPrompts(rows, NOW)).toEqual([
      { paymentId: "pay-a", checkoutRequestId: CHECKOUT_A },
      { paymentId: "pay-b", checkoutRequestId: CHECKOUT_B },
    ]);
  });

  it("expires holds, then reconciles that booking, and keeps the page up if Daraja fails", async () => {
    const order: string[] = [];
    const log = vi.fn();

    await reconcileViewedBooking({
      bookingId: "booking-a",
      expireHolds: async () => {
        order.push("expire");
      },
      reconcileBooking: async (bookingId) => {
        order.push(bookingId);
        throw new Error("Daraja timeout");
      },
      log,
    });

    expect(order).toEqual(["expire", "booking-a"]);
    expect(log).toHaveBeenCalledWith("Daraja timeout");
  });

  it("does not reconcile when hold expiry fails", async () => {
    const reconcileBooking = vi.fn();

    await expect(
      reconcileViewedBooking({
        bookingId: "booking-a",
        expireHolds: async () => {
          throw new Error("holds unavailable");
        },
        reconcileBooking,
      }),
    ).rejects.toThrow("holds unavailable");
    expect(reconcileBooking).not.toHaveBeenCalled();
  });
});

describe("daily payment sweep", () => {
  it("expires holds before the Daraja sweep and reports the query", async () => {
    const order: string[] = [];

    const result = await reconcileDailyPayments({
      expireHolds: async () => {
        order.push("expire");
      },
      reconcilePending: async () => {
        order.push("reconcile");
        return { queried: 3, applied: 1 };
      },
    });

    expect(order).toEqual(["expire", "reconcile"]);
    expect(result).toEqual({ queried: 3, applied: 1 });
  });

  it("fails the cron when the sweep throws, after holds were expired", async () => {
    const expireHolds = vi.fn(async () => {});

    await expect(
      reconcileDailyPayments({
        expireHolds,
        reconcilePending: async () => {
          throw new Error("database unavailable");
        },
      }),
    ).rejects.toThrow("database unavailable");
    expect(expireHolds).toHaveBeenCalledOnce();
  });
});
