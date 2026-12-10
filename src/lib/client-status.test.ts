import { describe, expect, it } from "vitest";
import { CLIENT_STATUS_COPY } from "@/lib/client-status";

describe("client booking copy", () => {
  it("does not tell the guest to pay M-Pesa in the app", () => {
    expect(CLIENT_STATUS_COPY.quoting.message).not.toMatch(/M-Pesa/);
    expect(CLIENT_STATUS_COPY.quoting.message).toMatch(/contact you/i);
  });

  it("labels a recorded deposit as a simulated payment", () => {
    const copy = CLIENT_STATUS_COPY.deposit_paid;
    expect(`${copy.title} ${copy.message}`).toMatch(/simulated|test/i);
    expect(copy.message).toMatch(/no M-Pesa charge/i);
  });

  it("does not promise a reminder the app does not send", () => {
    expect(CLIENT_STATUS_COPY.confirmed.message).not.toMatch(/remind/i);
  });
});
