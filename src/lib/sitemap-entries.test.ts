import { describe, expect, it, vi } from "vitest";
import { LEGAL_NAV } from "@/lib/legal-nav";
import {
  buildSitemap,
  sitemapForRequest,
  type IndexableListings,
} from "@/lib/sitemap-entries";

const ORIGIN = "https://bustani.example.com";

const LISTINGS: IndexableListings = {
  venues: [
    {
      slug: "real-garden",
      isSimulated: false,
      updatedAt: "2026-12-01T00:00:00+00:00",
    },
    { slug: "sample-garden", isSimulated: true, updatedAt: "2026-12-01T00:00:00+00:00" },
    { slug: "../admin", isSimulated: false },
    { slug: "__build_only__", isSimulated: false },
  ],
  vendors: [
    {
      id: "00000000-0000-4000-8000-000000000010",
      isSimulated: false,
      updatedAt: "2026-12-02T00:00:00+00:00",
    },
    {
      id: "00000000-0000-4000-8000-000000000011",
      isSimulated: true,
    },
    { id: "not-a-uuid", isSimulated: false },
  ],
};

function paths(origin: string, listings: IndexableListings): string[] {
  return buildSitemap(origin, listings).map((item) =>
    item.url.slice(origin.length),
  );
}

describe("sitemap entries", () => {
  it("lists the directory, legal pages, and bookable venues and vendors", () => {
    expect(paths(ORIGIN, LISTINGS)).toEqual([
      "/",
      ...LEGAL_NAV.map((item) => item.href),
      "/venues/real-garden",
      "/vendors/00000000-0000-4000-8000-000000000010",
    ]);
  });

  it("excludes sample listings and private paths", () => {
    const urls = buildSitemap(ORIGIN, LISTINGS).map((item) => item.url);

    expect(urls.some((url) => url.includes("sample-garden"))).toBe(false);
    expect(urls.some((url) => url.includes("not-a-uuid"))).toBe(false);
    for (const blocked of ["/admin", "/api", "/bookings", "/request-sent", "/offline"]) {
      expect(urls.some((url) => url === `${ORIGIN}${blocked}` || url.startsWith(`${ORIGIN}${blocked}/`))).toBe(
        false,
      );
    }
  });

  it("keeps static pages when the database is not live", async () => {
    const load = vi.fn(async () => {
      throw new Error("should not be called");
    });

    const entries = await sitemapForRequest({
      origin: ORIGIN,
      live: false,
      load,
    });

    expect(load).not.toHaveBeenCalled();
    expect(entries.map((item) => item.url)).toEqual([
      `${ORIGIN}/`,
      ...LEGAL_NAV.map((item) => `${ORIGIN}${item.href}`),
    ]);
  });

  it("keeps static pages when the database read fails", async () => {
    const entries = await sitemapForRequest({
      origin: ORIGIN,
      live: true,
      load: async () => {
        throw new Error("connection refused");
      },
    });

    expect(entries.map((item) => new URL(item.url).pathname)).toEqual([
      "/",
      ...LEGAL_NAV.map((item) => item.href),
    ]);
  });
});
