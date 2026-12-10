import { describe, expect, it } from "vitest";
import { dispatchChannelLabel, paymentReferenceLabel } from "@/lib/format";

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

describe("dispatchChannelLabel", () => {
  it("says simulated channels were not sent", () => {
    expect(dispatchChannelLabel("simulated_whatsapp")).toBe(
      "Simulated WhatsApp, not sent",
    );
    expect(dispatchChannelLabel("simulated_sms")).toBe("Simulated SMS, not sent");
  });
});
