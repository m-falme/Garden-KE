import { describe, expect, it } from "vitest";
import {
  cancellationConfirmCopy,
  recordedCancellationCopy,
  refundRuleSummary,
} from "@/lib/cancellation-copy";

const eventDate = "2026-12-20";

describe("refundRuleSummary", () => {
  it("states the 7-day refund and the later forfeit", () => {
    expect(refundRuleSummary()).toBe(
      "Cancel 7 or more days before the event and the deposit is refunded in full. Cancel later and the deposit is forfeited.",
    );
  });
});

describe("cancellationConfirmCopy", () => {
  it("says nothing is refunded when no deposit is held", () => {
    const text = cancellationConfirmCopy({
      fromStatus: "quoting",
      eventDate,
      cancelledAt: new Date("2026-12-01T12:00:00Z"),
      succeededDepositKes: null,
    });
    expect(text).toContain("No deposit is refunded");
    expect(text).toContain("No WhatsApp or SMS is sent");
  });

  it("says the deposit is refunded 7 or more days before the event", () => {
    const text = cancellationConfirmCopy({
      fromStatus: "confirmed",
      eventDate,
      cancelledAt: new Date("2026-12-01T12:00:00Z"),
      succeededDepositKes: 13500,
    });
    expect(text).toContain("KES 13,500 is refunded in full");
    expect(text).toContain("does not send the money");
  });

  it("says the deposit is forfeited inside the 7-day window", () => {
    const text = cancellationConfirmCopy({
      fromStatus: "deposit_paid",
      eventDate,
      cancelledAt: new Date("2026-12-18T12:00:00Z"),
      succeededDepositKes: 13500,
    });
    expect(text).toContain("KES 13,500 is forfeited");
    expect(text).toContain("fewer than 7 days");
  });
});

describe("recordedCancellationCopy", () => {
  it("distinguishes no deposit, a recorded refund, and a forfeit", () => {
    expect(
      recordedCancellationCopy({ depositKes: null, refundRecorded: false }),
    ).toContain("nothing is refunded or forfeited");
    expect(
      recordedCancellationCopy({ depositKes: 13500, refundRecorded: true }),
    ).toContain("is refunded in full");
    expect(
      recordedCancellationCopy({ depositKes: 13500, refundRecorded: false }),
    ).toContain("is forfeited");
  });
});
