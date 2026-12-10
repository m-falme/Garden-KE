import { describe, expect, it } from "vitest";
import { phoneEntryNote } from "@/lib/phone-entry";

describe("phoneEntryNote", () => {
  it("explains the accepted shapes when the field is empty", () => {
    expect(phoneEntryNote("")).toEqual({
      ok: false,
      text: "Use 07xx, 01xx, or 2547xx.",
    });
  });

  it("normalises 07xx, 01xx, and 2547xx", () => {
    expect(phoneEntryNote("0712 345 678")).toEqual({
      ok: true,
      text: "We'll use +254712345678.",
    });
    expect(phoneEntryNote("0112 345 678")).toEqual({
      ok: true,
      text: "We'll use +254112345678.",
    });
    expect(phoneEntryNote("254712345678")).toEqual({
      ok: true,
      text: "We'll use +254712345678.",
    });
    expect(phoneEntryNote("+254712345678").ok).toBe(true);
  });

  it("rejects a number that is not a Kenyan mobile", () => {
    expect(phoneEntryNote("0812 345 678").ok).toBe(false);
    expect(phoneEntryNote("12345").text).toContain("07xx");
  });
});
