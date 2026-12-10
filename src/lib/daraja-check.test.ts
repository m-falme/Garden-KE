import { describe, expect, it } from "vitest";
import { darajaCheckLine } from "../../scripts/daraja-check";

describe("daraja:check output", () => {
  it("reports OK or FAIL with the HTTP status and nothing else", () => {
    expect(darajaCheckLine(true, 200)).toBe("OK (HTTP 200)");
    expect(darajaCheckLine(false, 401)).toBe("FAIL (HTTP 401)");
    expect(darajaCheckLine(false, null)).toBe("FAIL (no HTTP response)");
    expect(darajaCheckLine(true, 200)).not.toMatch(/token|secret|key/i);
  });
});