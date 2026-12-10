import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CURRENT_CACHES,
  OFFLINE_CACHE,
  STATIC_CACHE,
  SW_CACHE_VERSION,
  classifyRequest,
  isRetiredCache,
  type SwRequest,
} from "@/lib/sw-policy";

function request(overrides: Partial<SwRequest> = {}): SwRequest {
  return {
    method: "GET",
    sameOrigin: true,
    pathname: "/",
    mode: "navigate",
    ...overrides,
  };
}

type Classifier = (request: SwRequest) => string;

function workerClassifier(): Classifier {
  const source = readFileSync("public/sw.js", "utf8");
  const start = source.indexOf("/* sw-policy:start */");
  const end = source.indexOf("/* sw-policy:end */");
  const body = source.slice(start, end);
  return new Function(`${body} return classifyRequest;`)() as Classifier;
}

describe("service worker routing", () => {
  const cases: Array<[string, SwRequest, string]> = [
    ["home navigation", request(), "network-navigation"],
    [
      "venue navigation",
      request({ pathname: "/venues/karen-rose-garden" }),
      "network-navigation",
    ],
    ["booking navigation", request({ pathname: "/bookings" }), "network-navigation"],
    [
      "request receipt",
      request({ pathname: "/request-sent/11111111-1111-4111-8111-111111111111" }),
      "network-navigation",
    ],
    ["offline navigation", request({ pathname: "/offline" }), "network-navigation"],
    ["admin", request({ pathname: "/admin" }), "ignore"],
    ["admin login", request({ pathname: "/admin/login" }), "ignore"],
    ["api", request({ pathname: "/api" }), "ignore"],
    [
      "daraja callback",
      request({ pathname: "/api/payments/daraja/callback/token" }),
      "ignore",
    ],
    [
      "daraja reconcile",
      request({ pathname: "/api/payments/daraja/reconcile" }),
      "ignore",
    ],
    [
      "daraja post",
      request({
        method: "POST",
        pathname: "/api/payments/daraja/callback/token",
        mode: "cors",
      }),
      "ignore",
    ],
    [
      "hashed script",
      request({ pathname: "/_next/static/chunks/app-abc123.js", mode: "no-cors" }),
      "cache-static",
    ],
    [
      "hashed font",
      request({
        pathname: "/_next/static/media/inter-latin-abc123.woff2",
        mode: "cors",
      }),
      "cache-static",
    ],
    [
      "rsc payload",
      request({ pathname: "/venues/karen-rose-garden", mode: "cors" }),
      "ignore",
    ],
    [
      "generated icon",
      request({ pathname: "/icons/512", mode: "no-cors" }),
      "ignore",
    ],
    [
      "open graph image",
      request({ pathname: "/venues/karen-rose-garden/og", mode: "cors" }),
      "ignore",
    ],
    [
      "cross origin image",
      request({
        sameOrigin: false,
        pathname: "/storage/v1/object/public/covers/a.jpg",
        mode: "no-cors",
      }),
      "ignore",
    ],
  ];

  it.each(cases)("%s", (_name, input, decision) => {
    expect(classifyRequest(input)).toBe(decision);
    expect(workerClassifier()(input)).toBe(decision);
  });

  it("drops old page caches and keeps the current ones", () => {
    expect(isRetiredCache("bustani-pages-v1")).toBe(true);
    expect(isRetiredCache(OFFLINE_CACHE)).toBe(false);
    expect(isRetiredCache(STATIC_CACHE)).toBe(false);
    expect(isRetiredCache("other-cache")).toBe(false);
    expect(CURRENT_CACHES).toEqual([
      `bustani-offline-${SW_CACHE_VERSION}`,
      `bustani-static-${SW_CACHE_VERSION}`,
    ]);
  });

  it("does not store navigations and only cache-puts hashed files", () => {
    const source = readFileSync("public/sw.js", "utf8");
    const navigation = source.slice(
      source.indexOf("async function networkNavigation"),
      source.indexOf("async function cacheFirstStatic"),
    );
    const assets = source.slice(source.indexOf("async function cacheFirstStatic"));

    expect(source).toContain(`const CACHE_VERSION = "${SW_CACHE_VERSION}"`);
    expect(source).toContain("bustani-offline-${CACHE_VERSION}");
    expect(source).toContain("bustani-static-${CACHE_VERSION}");
    expect(source).not.toContain("PAGE_CACHE");
    expect(source).not.toContain("bustani-pages");
    expect(navigation).not.toContain(".put(");
    expect(navigation).toContain("caches.match");
    expect(assets).toContain("cache.put");
    expect(assets).toContain("STATIC_CACHE");
  });
});
