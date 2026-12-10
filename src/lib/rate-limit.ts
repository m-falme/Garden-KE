export type RateLimitRule = {
  scope: string;
  limit: number;
  windowSeconds: number;
};

// Windows are sized for a small public marketplace, including shared mobile
// IPs. Lookup is also limited per phone, which is what stops reference guessing.
export const RATE_LIMITS = {
  createBooking: { scope: "booking-create", limit: 8, windowSeconds: 60 * 60 },
  availability: { scope: "availability", limit: 120, windowSeconds: 60 },
  lookupIp: { scope: "lookup-ip", limit: 20, windowSeconds: 15 * 60 },
  lookupPhone: { scope: "lookup-phone", limit: 5, windowSeconds: 15 * 60 },
  adminLogin: { scope: "admin-login", limit: 10, windowSeconds: 15 * 60 },
  payDepositBooking: { scope: "pay-booking", limit: 5, windowSeconds: 15 * 60 },
  payDepositPhone: { scope: "pay-phone", limit: 5, windowSeconds: 15 * 60 },
  payDepositPoll: { scope: "pay-poll", limit: 40, windowSeconds: 60 },
  darajaCallback: { scope: "daraja-callback", limit: 60, windowSeconds: 60 },
  mpesaRecheck: { scope: "mpesa-recheck", limit: 6, windowSeconds: 5 * 60 },
} as const satisfies Record<string, RateLimitRule>;

export const RATE_LIMIT_MESSAGE =
  "Too many attempts. Please wait a few minutes and try again.";

export const RATE_LIMIT_UNAVAILABLE_MESSAGE =
  "We could not complete that just now. Please try again shortly.";

const SCOPE_PATTERN = /^[a-z0-9-]{1,40}$/;
const KEY_PATTERN = /^[a-z0-9-]{1,40}:[0-9a-f]{64}$/;
const COUNTER_CAP = 1_000_000;

export function rateLimitKeyPattern(): RegExp {
  return KEY_PATTERN;
}

function firstCsvValue(value: string | null): string | null {
  if (!value) return null;
  const first = value.split(",")[0]?.trim() ?? "";
  return first === "" ? null : first;
}

function lastCsvValue(value: string | null): string | null {
  if (!value) return null;
  const parts = value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
  return parts.at(-1) ?? null;
}

// On Vercel, x-vercel-forwarded-for is set by the platform. The left-most
// address is the client. A caller-supplied X-Forwarded-For is only used when
// that header is absent (local dev), and then the right-most hop is taken
// because the left-most value is client-controlled.
export function clientIpFromHeaders(headerList: {
  get(name: string): string | null;
}): string {
  const vercelIp = firstCsvValue(headerList.get("x-vercel-forwarded-for"));
  if (vercelIp) return vercelIp;

  const realIp = headerList.get("x-real-ip")?.trim() ?? "";
  if (realIp !== "") return realIp;

  return lastCsvValue(headerList.get("x-forwarded-for")) ?? "unknown";
}

export function consumeFixedWindow(
  current: { windowStartMs: number; count: number } | null,
  nowMs: number,
  rule: Pick<RateLimitRule, "limit" | "windowSeconds">,
): { windowStartMs: number; count: number; allowed: boolean } {
  if (!Number.isInteger(rule.windowSeconds) || rule.windowSeconds < 1) {
    throw new Error("Invalid rate limit window");
  }
  if (!Number.isInteger(rule.limit) || rule.limit < 1) {
    throw new Error("Invalid rate limit");
  }
  if (!Number.isFinite(nowMs)) {
    throw new Error("Invalid rate limit time");
  }

  const windowMs = rule.windowSeconds * 1000;
  const windowStartMs = Math.floor(nowMs / windowMs) * windowMs;
  const sameWindow =
    current !== null && current.windowStartMs === windowStartMs;
  const count = Math.min(sameWindow ? current.count + 1 : 1, COUNTER_CAP);

  return {
    windowStartMs,
    count,
    allowed: count <= rule.limit,
  };
}

export async function rateLimitKey(
  scope: string,
  subject: string,
  pepper: string,
): Promise<string> {
  if (!SCOPE_PATTERN.test(scope)) {
    throw new Error("Invalid rate limit scope");
  }
  if (pepper === "") {
    throw new Error("Missing rate limit pepper");
  }

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`bustani-rate-limit.v1\0${scope}\0${subject}`),
  );
  const hex = [...new Uint8Array(signature)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  const bucketKey = `${scope}:${hex}`;
  if (!KEY_PATTERN.test(bucketKey)) {
    throw new Error("Invalid rate limit key");
  }
  return bucketKey;
}
