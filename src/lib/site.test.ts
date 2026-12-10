import { afterEach, describe, expect, it, vi } from "vitest";
import { PLACEHOLDER_SITE_URL, getSiteUrl } from "@/lib/site";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("site url", () => {
  it("uses the placeholder when the origin is missing", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(getSiteUrl().href).toBe(`${PLACEHOLDER_SITE_URL}/`);
  });

  it("uses a bare http(s) origin", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", " https://bustani.example.com ");
    expect(getSiteUrl().origin).toBe("https://bustani.example.com");
  });

  it("rejects an origin that includes a path", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://bustani.example.com/app");
    expect(getSiteUrl().origin).toBe(PLACEHOLDER_SITE_URL);
  });
});
