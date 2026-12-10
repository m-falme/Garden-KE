import { describe, expect, it } from "vitest";
import {
  PRIVATE_CACHE_CONTROL,
  PRIVATE_CACHE_SOURCES,
  privateCacheHeaders,
} from "@/lib/cache-policy";

describe("private response caching", () => {
  it("marks admin, booking, and payment routes no-store", () => {
    const sources = privateCacheHeaders().map((entry) => entry.source);

    expect(sources).toEqual([...PRIVATE_CACHE_SOURCES]);
    expect(sources).toContain("/admin");
    expect(sources).toContain("/bookings/:path*");
    expect(sources).toContain("/request-sent/:path*");
    expect(sources).toContain("/api/:path*");
    expect(sources).not.toContain("/");
    expect(sources).not.toContain("/venues/:path*");

    for (const entry of privateCacheHeaders()) {
      expect(entry.headers).toContainEqual({
        key: "Cache-Control",
        value: PRIVATE_CACHE_CONTROL,
      });
      expect(entry.headers).toContainEqual({
        key: "CDN-Cache-Control",
        value: "no-store",
      });
      expect(PRIVATE_CACHE_CONTROL).toContain("private");
      expect(PRIVATE_CACHE_CONTROL).toContain("no-store");
    }
  });
});
