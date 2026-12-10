import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND_CREAM, BRAND_GREEN } from "@/lib/brand";

describe("design tokens", () => {
  it("uses the brand green and cream from brand.ts", () => {
    const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");
    expect(css).toContain(`--background: ${BRAND_CREAM}`);
    expect(css).toContain(`--primary: ${BRAND_GREEN}`);
    expect(css).toContain(`--primary-foreground: ${BRAND_CREAM}`);
    expect(css).toContain(`--ring: ${BRAND_GREEN}`);
  });
});
