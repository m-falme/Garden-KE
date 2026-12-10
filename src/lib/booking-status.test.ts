import { describe, expect, it } from "vitest";
import {
  BOOKING_STATUSES,
  STATUS_LABELS,
  canTransition,
  getNextStatuses,
  parseBookingStatus,
} from "@/lib/booking-status";

describe("booking status rules", () => {
  it("allows the normal path from inquiry to confirmed", () => {
    expect(canTransition("inquiry", "quoting")).toBe(true);
    expect(canTransition("quoting", "deposit_paid")).toBe(true);
    expect(canTransition("deposit_paid", "confirmed")).toBe(true);
  });

  it("does not allow skipping steps", () => {
    expect(canTransition("inquiry", "confirmed")).toBe(false);
    expect(canTransition("inquiry", "deposit_paid")).toBe(false);
    expect(canTransition("quoting", "confirmed")).toBe(false);
  });

  it("does not allow going backwards", () => {
    expect(canTransition("confirmed", "quoting")).toBe(false);
    expect(canTransition("deposit_paid", "inquiry")).toBe(false);
  });

  it("allows cancelling from every active status", () => {
    for (const status of ["inquiry", "quoting", "deposit_paid", "confirmed"] as const) {
      expect(canTransition(status, "cancelled")).toBe(true);
    }
  });

  it("treats cancelled as final", () => {
    expect(getNextStatuses("cancelled")).toEqual([]);
    for (const status of BOOKING_STATUSES) {
      expect(canTransition("cancelled", status)).toBe(false);
    }
  });

  it("lets a quote lapse into expired and then stops", () => {
    expect(canTransition("quoting", "expired")).toBe(true);
    expect(canTransition("inquiry", "expired")).toBe(false);
    expect(canTransition("deposit_paid", "expired")).toBe(false);
    expect(getNextStatuses("quoting")).toEqual(["deposit_paid", "cancelled"]);
    expect(getNextStatuses("expired")).toEqual([]);
    for (const status of BOOKING_STATUSES) {
      expect(canTransition("expired", status)).toBe(false);
    }
  });

  it("never lets a status move to itself", () => {
    for (const status of BOOKING_STATUSES) {
      expect(canTransition(status, status)).toBe(false);
    }
  });

  it("has a readable label for every status", () => {
    for (const status of BOOKING_STATUSES) {
      expect(STATUS_LABELS[status]).toBeTruthy();
    }
  });
});

describe("parseBookingStatus", () => {
  it("returns a real status unchanged", () => {
    expect(parseBookingStatus("quoting")).toBe("quoting");
  });

  it("returns undefined for anything else", () => {
    expect(parseBookingStatus("banana")).toBeUndefined();
    expect(parseBookingStatus(42)).toBeUndefined();
    expect(parseBookingStatus(undefined)).toBeUndefined();
    expect(parseBookingStatus(["quoting"])).toBeUndefined();
  });
});