import { describe, expect, it } from "vitest";
import {
  bookingRequestSchema,
  normalizeKenyanPhone,
} from "@/lib/booking-schema";

describe("normalizeKenyanPhone", () => {
  it("turns local numbers into international format", () => {
    expect(normalizeKenyanPhone("0712 345 678")).toBe("+254712345678");
    expect(normalizeKenyanPhone("0712-345-678")).toBe("+254712345678");
    expect(normalizeKenyanPhone("0112345678")).toBe("+254112345678");
  });

  it("accepts numbers already in international format", () => {
    expect(normalizeKenyanPhone("+254712345678")).toBe("+254712345678");
    expect(normalizeKenyanPhone("254712345678")).toBe("+254712345678");
  });

  it("always returns a full 13-character number", () => {
    expect(normalizeKenyanPhone("0712345678")).toHaveLength(13);
  });

  it("rejects numbers that are not Kenyan mobiles", () => {
    expect(normalizeKenyanPhone("12345")).toBeNull();
    expect(normalizeKenyanPhone("0812345678")).toBeNull();
    expect(normalizeKenyanPhone("07123456789")).toBeNull();
    expect(normalizeKenyanPhone("not a number")).toBeNull();
  });
});

describe("bookingRequestSchema", () => {
  const valid = {
    venueSlug: "karen-rose-garden",
    clientName: "Test Client",
    clientPhone: "0712 345 678",
    eventDate: "2027-01-16",
    guestCount: "40",
    eventType: "Birthday",
    selection: {},
  };

  it("accepts a good request and tidies the values", () => {
    const result = bookingRequestSchema.safeParse(valid);

    expect(result.success).toBe(true);
    expect(result.data?.clientPhone).toBe("+254712345678");
    expect(result.data?.guestCount).toBe(40);
  });

  it("rejects a date that does not exist", () => {
    const result = bookingRequestSchema.safeParse({
      ...valid,
      eventDate: "2027-02-31",
    });
    expect(result.success).toBe(false);
  });

  it("rejects zero guests", () => {
    const result = bookingRequestSchema.safeParse({ ...valid, guestCount: "0" });
    expect(result.success).toBe(false);
  });

  it("rejects an event type that is not on the list", () => {
    const result = bookingRequestSchema.safeParse({
      ...valid,
      eventType: "Not an event",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a platform vendor choice with no vendor", () => {
    const result = bookingRequestSchema.safeParse({
      ...valid,
      selection: { sound: { fulfillment: "platform_vendor" } },
    });
    expect(result.success).toBe(false);
  });
});