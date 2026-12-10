import { describe, expect, it } from "vitest";
import { dispatchChannelLabel, paymentReferenceLabel } from "@/lib/format";
import { estimateDepositSplit, formatKes } from "@/lib/pricing";

describe("paymentReferenceLabel", () => {
  it("labels a simulated provider reference as a test payment", () => {
    expect(paymentReferenceLabel("SIM-GRD-101-1")).toBe(
      "SIM-GRD-101-1 (simulated test payment)",
    );
  });

  it("leaves an empty reference as none", () => {
    expect(paymentReferenceLabel(null)).toBe("None");
    expect(paymentReferenceLabel("  ")).toBe("None");
  });

  it("shows any other reference unchanged", () => {
    expect(paymentReferenceLabel("MPESA-1")).toBe("MPESA-1");
  });
});

describe("formatKes", () => {
  it("groups whole shillings with commas", () => {
    expect(formatKes(45000)).toBe("KES 45,000");
    expect(formatKes(13500)).toBe("KES 13,500");
    expect(formatKes(0)).toBe("KES 0");
    expect(formatKes(999)).toBe("KES 999");
    expect(formatKes(1000000)).toBe("KES 1,000,000");
  });

  it("rounds to the nearest shilling and keeps a minus sign", () => {
    expect(formatKes(45000.6)).toBe("KES 45,001");
    expect(formatKes(-2500)).toBe("KES -2,500");
  });
});

describe("estimateDepositSplit", () => {
  it("splits a total into the 30% deposit and the 70% balance", () => {
    expect(estimateDepositSplit(45000)).toEqual({
      depositKes: 13500,
      balanceKes: 31500,
    });
  });
});

describe("dispatchChannelLabel", () => {
  it("says simulated channels were not sent", () => {
    expect(dispatchChannelLabel("simulated_whatsapp")).toBe(
      "Simulated WhatsApp, not sent",
    );
    expect(dispatchChannelLabel("simulated_sms")).toBe("Simulated SMS, not sent");
  });
});
