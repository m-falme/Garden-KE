export const PRIVATE_CACHE_CONTROL =
  "private, no-store, max-age=0, must-revalidate";

/**
 * Cookie-gated and payment routes. Next's cache components can still
 * cache a static shell; these headers stop a shared cache from storing
 * the response.
 */
export const PRIVATE_CACHE_SOURCES = [
  "/admin",
  "/admin/:path*",
  "/bookings",
  "/bookings/:path*",
  "/request-sent",
  "/request-sent/:path*",
  "/api/:path*",
] as const;

export function privateCacheHeaders(): {
  source: string;
  headers: { key: string; value: string }[];
}[] {
  return PRIVATE_CACHE_SOURCES.map((source) => ({
    source,
    headers: [
      { key: "Cache-Control", value: PRIVATE_CACHE_CONTROL },
      { key: "CDN-Cache-Control", value: "no-store" },
      { key: "Vary", value: "Cookie" },
    ],
  }));
}
