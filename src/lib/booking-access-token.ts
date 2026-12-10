const TOKEN_PREFIX = "bustani-booking-access.v1";
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const BOOKING_ACCESS_TTL_SECONDS = 60 * 60 * 24 * 7;
export const BOOKING_ACCESS_LIMIT = 8;

export type AccessGrant = {
  id: string;
  exp: number;
};

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> | null {
  if (value === "" || value.length > 4096 || !/^[A-Za-z0-9_-]+$/.test(value)) {
    return null;
  }
  try {
    const padded =
      value.replaceAll("-", "+").replaceAll("_", "/") +
      "=".repeat((4 - (value.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  if (secret === "") {
    throw new Error("Missing booking access secret");
  }
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

function parseGrants(payload: unknown): AccessGrant[] | null {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return null;
  }
  if (!("v" in payload) || payload.v !== 1 || !("grants" in payload)) {
    return null;
  }
  if (!Array.isArray(payload.grants) || payload.grants.length > BOOKING_ACCESS_LIMIT) {
    return null;
  }

  const grants: AccessGrant[] = [];
  for (const entry of payload.grants) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      return null;
    }
    if (
      !("id" in entry) ||
      !("exp" in entry) ||
      typeof entry.id !== "string" ||
      typeof entry.exp !== "number" ||
      !isUuid(entry.id) ||
      !Number.isSafeInteger(entry.exp)
    ) {
      return null;
    }
    grants.push({ id: entry.id.toLowerCase(), exp: entry.exp });
  }
  return grants;
}

export function withBookingGrant(
  grants: readonly AccessGrant[],
  bookingId: string,
  nowSeconds: number,
  ttlSeconds = BOOKING_ACCESS_TTL_SECONDS,
): AccessGrant[] {
  if (!isUuid(bookingId)) {
    throw new Error("Booking access requires a booking id");
  }
  const id = bookingId.toLowerCase();
  const next: AccessGrant[] = [{ id, exp: nowSeconds + ttlSeconds }];
  for (const grant of grants) {
    const grantId = grant.id.toLowerCase();
    if (grantId === id || grant.exp <= nowSeconds) continue;
    next.push({ id: grantId, exp: grant.exp });
    if (next.length === BOOKING_ACCESS_LIMIT) break;
  }
  return next;
}

export function bookingAccessAllows(
  grants: readonly AccessGrant[],
  bookingId: string,
  nowSeconds: number,
): boolean {
  const id = bookingId.toLowerCase();
  return grants.some((grant) => grant.id === id && grant.exp > nowSeconds);
}

export async function signBookingAccess(
  grants: readonly AccessGrant[],
  secret: string,
): Promise<string> {
  const payload = bytesToBase64Url(
    new TextEncoder().encode(JSON.stringify({ v: 1, grants })),
  );
  const key = await hmacKey(secret);
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(`${TOKEN_PREFIX}\0${payload}`),
    ),
  );
  return `${payload}.${bytesToBase64Url(signature)}`;
}

export async function readBookingAccess(
  token: string,
  secret: string,
  nowSeconds: number,
): Promise<AccessGrant[]> {
  const parts = token.split(".");
  if (parts.length !== 2 || secret === "") return [];
  const [payload, signaturePart] = parts;
  if (!payload || !signaturePart) return [];

  const signature = base64UrlToBytes(signaturePart);
  if (!signature) return [];

  let valid = false;
  try {
    valid = await crypto.subtle.verify(
      "HMAC",
      await hmacKey(secret),
      signature,
      new TextEncoder().encode(`${TOKEN_PREFIX}\0${payload}`),
    );
  } catch {
    return [];
  }
  if (!valid) return [];

  const payloadBytes = base64UrlToBytes(payload);
  if (!payloadBytes) return [];

  try {
    const grants = parseGrants(
      JSON.parse(new TextDecoder().decode(payloadBytes)) as unknown,
    );
    if (!grants) return [];
    return grants.filter((grant) => grant.exp > nowSeconds);
  } catch {
    return [];
  }
}
