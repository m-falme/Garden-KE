import { describe, expect, it } from "vitest";
import { BOOKING_STATUSES } from "@/lib/booking-status";
import {
  buildPipelineMessages,
  type PipelineContext,
} from "@/services/pipeline.service";

const context: PipelineContext = {
  referenceCode: "GRD-101",
  clientName: "Wanjiku Kamau",
  clientPhone: "+254712345678",
  venueTitle: "Karen Rose Garden",
  venueOwnerPhone: "+254700000001",
  vendorPhones: ["+254700000002", "+254700000003"],
  eventDate: "2027-01-16",
  guestCount: 40,
  totalKes: 42000,
  depositKes: 12600,
};

describe("buildPipelineMessages", () => {
  it("never tells a venue or crew who the client is", () => {
    for (const status of BOOKING_STATUSES) {
      const messages = buildPipelineMessages(status, context);
      const outsiders = messages.filter(
        (message) => message.recipientType !== "client",
      );

      for (const message of outsiders) {
        expect(message.body).not.toContain("Wanjiku");
        expect(message.body).not.toContain("Kamau");
        expect(message.body).not.toContain("712345678");
      }
    }
  });

  it("sends nothing when a request is first received", () => {
    expect(buildPipelineMessages("inquiry", context)).toEqual([]);
  });

  it("sends the quote and deposit amount to the client only", () => {
    const messages = buildPipelineMessages("quoting", context);

    expect(messages).toHaveLength(1);
    expect(messages[0]?.recipientType).toBe("client");
    expect(messages[0]?.to).toBe("+254712345678");
    expect(messages[0]?.body).toContain("42,000");
    expect(messages[0]?.body).toContain("12,600");
    expect(messages[0]?.body).toContain("24 hours");
    expect(messages[0]?.body).toMatch(/due on the day/i);
  });

  it("only tells the client when a test deposit is recorded", () => {
    const messages = buildPipelineMessages("deposit_paid", context);

    expect(messages.map((message) => message.recipientType)).toEqual(["client"]);
    expect(messages[0]?.body).toMatch(/simulated test payment/i);
    expect(messages[0]?.body).not.toMatch(/we received your deposit/i);
    expect(messages[0]?.body).toContain("12,600");
  });

  it("tells the client when a real M-Pesa deposit is recorded", () => {
    const messages = buildPipelineMessages("deposit_paid", context, {
      depositProvider: "mpesa_daraja",
      receipt: "NLJ7RT61SV",
    });

    expect(messages).toHaveLength(1);
    expect(messages[0]?.body).toMatch(/M-Pesa deposit/i);
    expect(messages[0]?.body).toContain("NLJ7RT61SV");
    expect(messages[0]?.body).not.toMatch(/simulated|no M-Pesa charge/i);
    expect(messages[0]?.body).toMatch(/due on the day/i);
  });

  it("tells the client, venue and each crew member when confirmed", () => {
    const messages = buildPipelineMessages("confirmed", context);

    expect(messages.map((message) => message.recipientType)).toEqual([
      "client",
      "venue_owner",
      "vendor",
      "vendor",
    ]);
  });

  it("skips the venue message when the venue has no phone", () => {
    const messages = buildPipelineMessages("cancelled", {
      ...context,
      venueOwnerPhone: null,
    });

    expect(messages.map((message) => message.recipientType)).toEqual([
      "client",
      "vendor",
      "vendor",
    ]);
  });
});