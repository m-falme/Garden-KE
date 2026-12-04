const VERSION = "v1";
const OFFLINE_CACHE = `bustani-offline-${VERSION}`;
const STATIC_CACHE = `bustani-static-${VERSION}`;
const PAGE_CACHE = `bustani-pages-${VERSION}`;
const CURRENT_CACHES = [OFFLINE_CACHE, STATIC_CACHE, PAGE_CACHE];

const OFFLINE_URL = "/offline";
const MAX_PAGES = 30;
const MAX_STATIC_FILES = 120;
const NETWORK_TIMEOUT_MS = 4000;

const CACHEABLE_PATHS = new Set(["/", "/saved", "/profile", "/bookings"]);

function isCacheablePage(pathname) {
  return CACHEABLE_PATHS.has(pathname) || pathname.startsWith("/venues/");
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Network timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  const excess = keys.length - maxEntries;
  for (let index = 0; index < excess; index += 1) {
    await cache.delete(keys[index]);
  }
}

async function offlineResponse() {
  const cached = await caches.match(OFFLINE_URL);
  return cached ?? Response.error();
}

async function networkOnlyPage(request) {
  try {
    return await fetch(request);
  } catch {
    return offlineResponse();
  }
}

async function networkFirstPage(event) {
  const { request } = event;
  const cache = await caches.open(PAGE_CACHE);
  const cached = await cache.match(request);

  try {
    const network = fetch(request);
    const response = cached
      ? await withTimeout(network, NETWORK_TIMEOUT_MS)
      : await network;

    if (response.ok) {
      event.waitUntil(
        cache
          .put(request, response.clone())
          .then(() => trimCache(PAGE_CACHE, MAX_PAGES)),
      );
    }
    return response;
  } catch {
    return cached ?? (await offlineResponse());
  }
}

async function cacheFirstAsset(event) {
  const { request } = event;
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) {
    event.waitUntil(
      cache
        .put(request, response.clone())
        .then(() => trimCache(STATIC_CACHE, MAX_STATIC_FILES)),
    );
  }
  return response;
}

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
            .filter(
              (name) =>
                name.startsWith("bustani-") && !CURRENT_CACHES.includes(name),
            )
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      isCacheablePage(url.pathname)
        ? networkFirstPage(event)
        : networkOnlyPage(request),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirstAsset(event));
  }
});