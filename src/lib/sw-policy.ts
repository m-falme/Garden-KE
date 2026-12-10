export const SW_CACHE_VERSION = "v2";
export const OFFLINE_CACHE = `bustani-offline-${SW_CACHE_VERSION}`;
export const STATIC_CACHE = `bustani-static-${SW_CACHE_VERSION}`;
export const CURRENT_CACHES = [OFFLINE_CACHE, STATIC_CACHE] as const;
export const OFFLINE_PATH = "/offline";

export type SwDecision = "ignore" | "network-navigation" | "cache-static";

export type SwRequest = {
  method: string;
  sameOrigin: boolean;
  pathname: string;
  mode: string;
};

const NEVER_INTERCEPT = ["/admin", "/api"] as const;

function hasPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Admin and every API route, including `/api/payments/daraja/*`. */
export function isNeverIntercepted(pathname: string): boolean {
  return NEVER_INTERCEPT.some((prefix) => hasPrefix(pathname, prefix));
}

/** Content-hashed Next assets: JS, CSS, and font files under `/_next/static/`. */
export function isHashedStaticAsset(pathname: string): boolean {
  return pathname.startsWith("/_next/static/");
}

/**
 * Navigations are network-first and are not stored.
 * Cache-first is only for hashed static files.
 * Anything else, including RSC payloads and prices, is left to the browser.
 */
export function classifyRequest(request: SwRequest): SwDecision {
  if (request.method !== "GET") return "ignore";
  if (!request.sameOrigin) return "ignore";
  if (isNeverIntercepted(request.pathname)) return "ignore";
  if (request.mode === "navigate") return "network-navigation";
  if (isHashedStaticAsset(request.pathname)) return "cache-static";
  return "ignore";
}

export function isRetiredCache(
  name: string,
  current: readonly string[] = CURRENT_CACHES,
): boolean {
  return name.startsWith("bustani-") && !current.includes(name);
}
