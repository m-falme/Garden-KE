import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { HOLDING_STATUSES } from "@/services/availability.service";
import {
  RATE_LIMITS,
  clientIpFromHeaders,
  consumeFixedWindow,
  rateLimitKey,
  rateLimitKeyPattern,
} from "@/lib/rate-limit";

function headerList(values: Record<string, string>) {
  return {
    get(name: string) {
      return values[name] ?? null;
    },
  };
}

describe("fixed window limiter", () => {
  const rule = { limit: 2, windowSeconds: 60 };

  it("counts inside the window and blocks once the limit is passed", () => {
    const first = consumeFixedWindow(null, 5_000, rule);
    const second = consumeFixedWindow(first, 50_000, rule);
    const third = consumeFixedWindow(second, 59_999, rule);

    expect(first).toMatchObject({ windowStartMs: 0, count: 1, allowed: true });
    expect(second).toMatchObject({ windowStartMs: 0, count: 2, allowed: true });
    expect(third).toMatchObject({ windowStartMs: 0, count: 3, allowed: false });
  });

  it("resets the count when the window rolls", () => {
    const blocked = consumeFixedWindow(
      { windowStartMs: 0, count: 2 },
      59_999,
      rule,
    );
    const reset = consumeFixedWindow(blocked, 60_000, rule);

    expect(blocked.allowed).toBe(false);
    expect(reset).toMatchObject({ windowStartMs: 60_000, count: 1, allowed: true });
  });

  it("caps the stored count", () => {
    const next = consumeFixedWindow(
      { windowStartMs: 0, count: 1_000_000 },
      1_000,
      rule,
    );

    expect(next.count).toBe(1_000_000);
    expect(next.allowed).toBe(false);
  });

  it("keeps configured rules inside the database function's bounds", () => {
    for (const rule of Object.values(RATE_LIMITS)) {
      expect(rule.scope).toMatch(/^[a-z0-9-]{1,40}$/);
      expect(rule.limit).toBeGreaterThanOrEqual(1);
      expect(rule.limit).toBeLessThanOrEqual(1000);
      expect(rule.windowSeconds).toBeGreaterThanOrEqual(1);
      expect(rule.windowSeconds).toBeLessThanOrEqual(86_400);
    }
  });
});

describe("rate limit keys and client IP", () => {
  it("hashes the subject so the stored key is not the phone number", async () => {
    const phone = "+254712345678";
    const key = await rateLimitKey("lookup-phone", phone, "pepper");

    expect(key).toMatch(rateLimitKeyPattern());
    expect(key.startsWith("lookup-phone:")).toBe(true);
    expect(key).not.toContain(phone);
    expect(await rateLimitKey("lookup-phone", phone, "pepper")).toBe(key);
    expect(await rateLimitKey("lookup-ip", phone, "pepper")).not.toBe(key);
    expect(await rateLimitKey("lookup-phone", "+254700000000", "pepper")).not.toBe(
      key,
    );
  });

  it("trusts the Vercel client IP ahead of a spoofed forwarded header", () => {
    expect(
      clientIpFromHeaders(
        headerList({
          "x-forwarded-for": "1.2.3.4, 10.0.0.8",
          "x-vercel-forwarded-for": "203.0.113.9, 10.0.0.1",
          "x-real-ip": "198.51.100.4",
        }),
      ),
    ).toBe("203.0.113.9");
  });

  it("uses x-real-ip and then the right-most forwarded hop", () => {
    expect(
      clientIpFromHeaders(headerList({ "x-real-ip": " 198.51.100.4 " })),
    ).toBe("198.51.100.4");
    expect(
      clientIpFromHeaders(
        headerList({ "x-forwarded-for": "1.2.3.4, 203.0.113.10" }),
      ),
    ).toBe("203.0.113.10");
    expect(clientIpFromHeaders(headerList({}))).toBe("unknown");
  });
});

describe("security migration", () => {
  const sql = readdirSync("supabase/migrations")
    .filter((name) => name.endsWith("_security_hardening.sql"))
    .map((name) => readFileSync(`supabase/migrations/${name}`, "utf8"))
    .join("\n")
    .toLowerCase();

  it("revokes sequence usage and trigger execute from public roles", () => {
    expect(sql).toContain(
      "revoke all on sequence public.booking_reference_seq from public, anon, authenticated",
    );
    expect(sql).toContain(
      "revoke execute on function public.set_updated_at() from public, anon, authenticated",
    );
  });

  it("keeps the availability probe aligned with holding statuses", () => {
    expect(HOLDING_STATUSES).toEqual(["deposit_paid", "confirmed"]);
    for (const status of HOLDING_STATUSES) {
      expect(sql).toContain(`'${status}'::public.booking_status`);
    }
  });

  it("does not add policies on the private booking tables", () => {
    expect(sql).not.toMatch(/create policy[\s\S]*on public\.bookings/);
    expect(sql).not.toMatch(/create policy[\s\S]*on public\.booking_addons/);
    expect(sql).not.toMatch(/create policy[\s\S]*on public\.dispatch_logs/);
  });
});
