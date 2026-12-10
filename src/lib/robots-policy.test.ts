import { describe, expect, it } from "vitest";
import { isDisallowed, robotsRules } from "@/lib/robots-policy";

function rule(vercelEnv: string | undefined) {
  const rules = robotsRules(vercelEnv);
  if (Array.isArray(rules) || !rules) {
    throw new Error("expected one robots rule");
  }
  return rules;
}

describe("robots rules", () => {
  it("allows public pages and blocks private paths in production", () => {
    const production = rule("production");

    expect(isDisallowed("/", production)).toBe(false);
    expect(isDisallowed("/venues/karen-rose-garden", production)).toBe(false);
    expect(isDisallowed("/vendors/00000000-0000-4000-8000-000000000001", production)).toBe(
      false,
    );
    expect(isDisallowed("/terms", production)).toBe(false);
    expect(isDisallowed("/privacy", production)).toBe(false);
    expect(isDisallowed("/refunds", production)).toBe(false);
    expect(isDisallowed("/profile", production)).toBe(false);

    expect(isDisallowed("/admin", production)).toBe(true);
    expect(isDisallowed("/admin/login", production)).toBe(true);
    expect(isDisallowed("/api", production)).toBe(true);
    expect(isDisallowed("/api/payments/daraja/callback/token", production)).toBe(
      true,
    );
    expect(isDisallowed("/api/payments/daraja/reconcile", production)).toBe(true);
    expect(isDisallowed("/bookings", production)).toBe(true);
    expect(isDisallowed("/bookings/11111111-1111-4111-8111-111111111111", production)).toBe(
      true,
    );
    expect(isDisallowed("/request-sent", production)).toBe(true);
    expect(isDisallowed("/request-sent/11111111-1111-4111-8111-111111111111", production)).toBe(
      true,
    );
  });

  it("disallows the whole site outside production", () => {
    for (const env of [undefined, "", "preview", "development", "Production"]) {
      const rules = rule(env);
      expect(isDisallowed("/", rules)).toBe(true);
      expect(isDisallowed("/venues/karen-rose-garden", rules)).toBe(true);
      expect(isDisallowed("/terms", rules)).toBe(true);
    }
  });

  it("trims spaces around the production value", () => {
    expect(isDisallowed("/", rule(" production "))).toBe(false);
  });
});
