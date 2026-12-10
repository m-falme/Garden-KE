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
  });

  it("allows eval only in development", () => {
    expect(headerValue(false, "Content-Security-Policy")).not.toContain(
      "unsafe-eval",
    );
    expect(headerValue(true, "Content-Security-Policy")).toContain("unsafe-eval");
  });
});
