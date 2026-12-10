import { describe, expect, it } from "vitest";
import {
  adminLedgerNote,
  adminQuoteNote,
  depositFaqAnswer,
  howItWorksDeposit,
  requestSentDepositStep,
} from "@/lib/payment-copy";

describe("payment mode copy", () => {
  it("says simulated payments are simulated", () => {
    for (const text of [
      howItWorksDeposit("simulated"),
      depositFaqAnswer("simulated"),
      requestSentDepositStep("simulated"),
      adminQuoteNote("simulated"),
      adminLedgerNote("simulated"),
    ]) {
      expect(text).toMatch(/simulated/i);
      expect(text).not.toMatch(/No real money moves/);
    }
  });

  it("says a sandbox prompt is a Safaricom test and that no real money moves", () => {
    for (const text of [
      howItWorksDeposit("sandbox"),
      depositFaqAnswer("sandbox"),
      requestSentDepositStep("sandbox"),
      adminQuoteNote("sandbox"),
      adminLedgerNote("sandbox"),
    ]) {
      expect(text).toMatch(/Safaricom sends a test prompt/);
      expect(text).toMatch(/No real money moves/);
      expect(text).not.toMatch(/simulated/i);
    }
  });

  it("does not call a live prompt a test", () => {
    expect(howItWorksDeposit("live")).not.toMatch(/simulated|test prompt|No real money/i);
    expect(adminQuoteNote("live")).toMatch(/M-Pesa sends a prompt/);
  });
});