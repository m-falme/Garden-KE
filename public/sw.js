const CACHE_VERSION = "v2";
const OFFLINE_CACHE = `bustani-offline-${CACHE_VERSION}`;
const STATIC_CACHE = `bustani-static-${CACHE_VERSION}`;
const CURRENT_CACHES = [OFFLINE_CACHE, STATIC_CACHE];
const OFFLINE_URL = "/offline";

/* sw-policy:start */
function hasPrefix(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isNeverIntercepted(pathname) {
  return hasPrefix(pathname, "/admin") || hasPrefix(pathname, "/api");
}

function isHashedStaticAsset(pathname) {
  return pathname.startsWith("/_next/static/");
}

function classifyRequest(request) {
  if (request.method !== "GET") return "ignore";
  if (!request.sameOrigin) return "ignore";
  if (isNeverIntercepted(request.pathname)) return "ignore";
  if (request.mode === "navigate") return "network-navigation";
  if (isHashedStaticAsset(request.pathname)) return "cache-static";
  return "ignore";
}

function isRetiredCache(name, current) {
  return name.startsWith("bustani-") && !current.includes(name);
}
/* sw-policy:end */

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.add(OFFLINE_URL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => isRetiredCache(name, CURRENT_CACHES))
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function networkNavigation(request) {
  try {
    return await fetch(request);
  } catch {
    const cached = await caches.match(OFFLINE_URL);
    return cached || Response.error();
  }
}

async function cacheFirstStatic(event) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(event.request);
  if (cached) return cached;

  const response = await fetch(event.request);
  if (response.ok) {
    event.waitUntil(cache.put(event.request, response.clone()));
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const decision = classifyRequest({
    method: request.method,
    sameOrigin: url.origin === self.location.origin,
    pathname: url.pathname,
    mode: request.mode,
  });

  if (decision === "ignore") return;

  if (decision === "network-navigation") {
    event.respondWith(networkNavigation(request));
    return;
  }

  event.respondWith(cacheFirstStatic(event));
});
