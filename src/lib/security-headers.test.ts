import { describe, expect, it } from "vitest";
import { securityHeaders } from "@/lib/security-headers";

function headerValue(
  development: boolean,
  name: string,
): string {
  const header = securityHeaders({ development })[0]?.headers.find(
    (entry) => entry.key === name,
  );
  if (!header) throw new Error(`Missing ${name}`);
  return header.value;
}

describe("security headers", () => {
  it("sets a CSP that cannot be framed, plus the other baseline headers", () => {
    const headers = securityHeaders({ development: false })[0];

    expect(headers?.source).toBe("/(.*)");
    expect(headerValue(false, "Content-Security-Policy")).toContain(
      "frame-ancestors 'none'",
    );
    expect(headerValue(false, "Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(headerValue(false, "X-Content-Type-Options")).toBe("nosniff");
    expect(headerValue(false, "Permissions-Policy")).toContain("camera=()");
    expect(headerValue(false, "X-Frame-Options")).toBe("DENY");
    expect(headerValue(false, "Strict-Transport-Security")).toBe(
      "max-age=63072000; includeSubDomains",
    );
  });

  it("allows next/image and Supabase without opening the frame", () => {
    const policy = headerValue(false, "Content-Security-Policy");

    expect(policy).toContain("img-src 'self' blob: data: https://*.supabase.co");
    expect(policy).toContain("connect-src 'self' https://*.supabase.co wss://*.supabase.co");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("frame-src 'none'");
  });

  it("omits HSTS in development", () => {
    const headers = securityHeaders({ development: true })[0]?.headers ?? [];
    expect(headers.some((entry) => entry.key === "Strict-Transport-Security")).toBe(
      false,
    );
  });

  it("allows eval only in development", () => {
    expect(headerValue(false, "Content-Security-Policy")).not.toContain(
      "unsafe-eval",
    );
    expect(headerValue(true, "Content-Security-Policy")).toContain("unsafe-eval");
  });
});
