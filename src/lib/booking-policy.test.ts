import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DATE_TOO_SOON_MESSAGE,
  DEPOSIT_REFUND_LEAD_DAYS,
  MIN_BOOKING_LEAD_DAYS,
  QUOTE_HOLD_HOURS,
  depositRefundDecision,
  earliestBookableDate,
  effectiveBookingStatus,
  isBookableEventDate,
  isQuoteHoldActive,
  quoteHoldExpiresAt,
  quoteHoldHasLapsed,
  refundForCancellation,
} from "@/lib/booking-policy";

const LEDGER_MIGRATION =
  "supabase/migrations/20261210183100_booking_integrity_and_ledger.sql";

describe("lead time", () => {
  // 2026-06-10 22:00 UTC is 2026-06-11 01:00 in Nairobi.
  const now = new Date("2026-06-10T22:00:00.000Z");

  it("rejects past dates and today in Nairobi, and accepts tomorrow", () => {
    expect(earliestBookableDate(now)).toBe("2026-06-12");
    expect(isBookableEventDate("2026-06-10", now)).toBe(false);
    expect(isBookableEventDate("2026-06-11", now)).toBe(false);
    expect(isBookableEventDate("2026-06-12", now)).toBe(true);
  });

  it("uses the Nairobi date just after midnight UTC", () => {
    // 2026-06-11 21:30 UTC is still 2026-06-12 00:30 in Nairobi.
    const late = new Date("2026-06-11T21:30:00.000Z");
    expect(isBookableEventDate("2026-06-12", late)).toBe(false);
    expect(isBookableEventDate("2026-06-13", late)).toBe(true);
  });

  it("documents the rule in one sentence", () => {
    expect(DATE_TOO_SOON_MESSAGE).toMatch(/after today/i);
    expect(MIN_BOOKING_LEAD_DAYS).toBe(1);
  });
});

describe("quote hold", () => {
  const sent = new Date("2026-06-01T09:00:00.000Z");

  it("lasts the configured number of hours and ends on the exact timestamp", () => {
    const expires = quoteHoldExpiresAt(sent);
    const expiry = new Date(expires);

    expect(expiry.getTime() - sent.getTime()).toBe(QUOTE_HOLD_HOURS * 60 * 60 * 1000);
    expect(isQuoteHoldActive(expires, new Date(expiry.getTime() - 1))).toBe(true);
    expect(isQuoteHoldActive(expires, expiry)).toBe(false);
    expect(quoteHoldHasLapsed(expires, expiry)).toBe(true);
  });

  it("does not treat a missing timestamp as a lapsed hold", () => {
    expect(isQuoteHoldActive(null)).toBe(false);
    expect(quoteHoldHasLapsed(null)).toBe(false);
    expect(quoteHoldHasLapsed(undefined)).toBe(false);
  });

  it("shows a quoting booking as expired only after its hold lapses", () => {
    const expires = quoteHoldExpiresAt(sent);
    expect(effectiveBookingStatus("quoting", expires, sent)).toBe("quoting");
    expect(effectiveBookingStatus("quoting", expires, new Date(Date.parse(expires)))).toBe(
      "expired",
    );
    expect(effectiveBookingStatus("quoting", null, sent)).toBe("quoting");
    expect(effectiveBookingStatus("confirmed", expires, new Date(Date.parse(expires)))).toBe(
      "confirmed",
    );
  });
});

describe("deposit refund", () => {
  const eventDate = "2026-06-20";

  it("refunds the deposit 7 or more Nairobi days before the event", () => {
    // 2026-06-13 20:30 UTC is 2026-06-13 23:30 in Nairobi: exactly 7 days before.
    expect(depositRefundDecision(eventDate, new Date("2026-06-13T20:30:00.000Z"))).toBe(
      "refund_full",
    );
    expect(depositRefundDecision(eventDate, new Date("2026-06-01T12:00:00.000Z"))).toBe(
      "refund_full",
    );
    expect(DEPOSIT_REFUND_LEAD_DAYS).toBe(7);
  });

  it("keeps the deposit once Nairobi is inside the 7-day window", () => {
    // 2026-06-13 21:30 UTC is 2026-06-14 00:30 in Nairobi: 6 days before.
    expect(depositRefundDecision(eventDate, new Date("2026-06-13T21:30:00.000Z"))).toBe(
      "keep",
    );
    expect(depositRefundDecision(eventDate, new Date("2026-06-20T06:00:00.000Z"))).toBe(
      "keep",
    );
    expect(depositRefundDecision(eventDate, new Date("2026-06-21T06:00:00.000Z"))).toBe(
      "keep",
    );
  });

  it("records a refund only for a paid booking inside the window", () => {
    const early = new Date("2026-06-01T12:00:00.000Z");
    const late = new Date("2026-06-18T12:00:00.000Z");

    expect(
      refundForCancellation({
        fromStatus: "deposit_paid",
        eventDate,
        cancelledAt: early,
        succeededDepositKes: 12600,
      }),
    ).toEqual({ owed: true, amountKes: 12600 });
    expect(
      refundForCancellation({
        fromStatus: "confirmed",
        eventDate,
        cancelledAt: late,
        succeededDepositKes: 12600,
      }),
    ).toEqual({ owed: false, amountKes: 0 });
    expect(
      refundForCancellation({
        fromStatus: "quoting",
        eventDate,
        cancelledAt: early,
        succeededDepositKes: 12600,
      }),
    ).toEqual({ owed: false, amountKes: 0 });
    expect(
      refundForCancellation({
        fromStatus: "deposit_paid",
        eventDate,
        cancelledAt: early,
        succeededDepositKes: null,
      }),
    ).toEqual({ owed: false, amountKes: 0 });
  });
});

describe("policy constants match the migration", () => {
  const sql = readFileSync(LEDGER_MIGRATION, "utf8");

  it("keeps the lead time and the hold length in one place each", () => {
    expect(MIN_BOOKING_LEAD_DAYS).toBe(1);
    expect(QUOTE_HOLD_HOURS).toBe(24);
    expect(sql).toContain("MIN_BOOKING_LEAD_DAYS = 1");
    expect(sql).toContain("QUOTE_HOLD_HOURS (24)");
    expect(sql).toContain("ILLEGAL_STATUS");
    expect(sql).not.toMatch(
      /old\.status = 'inquiry'::public\.booking_status and new\.status in \([^)]*'confirmed'/,
    );
  });
});
