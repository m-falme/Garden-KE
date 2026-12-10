import { afterEach, describe, expect, it, vi } from "vitest";
import { allowSampleBookings } from "@/lib/sample-bookings";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("allowSampleBookings", () => {
  it("stays off when the flag is missing", () => {
    vi.stubEnv("ALLOW_SAMPLE_BOOKINGS", "");
    expect(allowSampleBookings()).toBe(false);
  });

  it("turns on only for the exact value true", () => {
    vi.stubEnv("ALLOW_SAMPLE_BOOKINGS", "true");
    expect(allowSampleBookings()).toBe(true);
  });

  it("ignores other values, including lookalikes", () => {
    for (const value of ["TRUE", "false", "1", "yes"]) {
      vi.stubEnv("ALLOW_SAMPLE_BOOKINGS", value);
      expect(allowSampleBookings()).toBe(false);
    }
  });

  it("ignores surrounding spaces only after trimming", () => {
    vi.stubEnv("ALLOW_SAMPLE_BOOKINGS", "  true  ");
    expect(allowSampleBookings()).toBe(true);
  });
});
