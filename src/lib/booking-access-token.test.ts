import { describe, expect, it } from "vitest";
import {
  BOOKING_ACCESS_LIMIT,
  BOOKING_ACCESS_TTL_SECONDS,
  bookingAccessAllows,
  readBookingAccess,
  signBookingAccess,
  withBookingGrant,
  type AccessGrant,
} from "@/lib/booking-access-token";

const SECRET = "test-booking-access-secret";
const NOW = 1_700_000_000;

function bookingId(n: number): string {
  return `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
}

describe("booking access tokens", () => {
  it("round-trips a grant and allows only that booking", async () => {
    const id = bookingId(1);
    const grants = withBookingGrant([], id, NOW);
    const token = await signBookingAccess(grants, SECRET);
    const read = await readBookingAccess(token, SECRET, NOW);

    expect(read).toEqual([{ id, exp: NOW + BOOKING_ACCESS_TTL_SECONDS }]);
    expect(bookingAccessAllows(read, id, NOW)).toBe(true);
    expect(bookingAccessAllows(read, bookingId(2), NOW)).toBe(false);
  });

  it("rejects a tampered payload, a tampered signature, and the wrong secret", async () => {
    const token = await signBookingAccess(
      withBookingGrant([], bookingId(1), NOW),
      SECRET,
    );
    const [payload, signature] = token.split(".");
    const flipped = signature?.endsWith("a")
      ? `${signature.slice(0, -1)}b`
      : `${signature}a`;

    expect(await readBookingAccess(`${payload}x.${signature}`, SECRET, NOW)).toEqual(
      [],
    );
    expect(await readBookingAccess(`${payload}.${flipped}`, SECRET, NOW)).toEqual(
      [],
    );
    expect(await readBookingAccess(token, "other-secret", NOW)).toEqual([]);
    expect(await readBookingAccess("not-a-token", SECRET, NOW)).toEqual([]);
    expect(await readBookingAccess("", SECRET, NOW)).toEqual([]);
  });

  it("drops expired grants", async () => {
    const id = bookingId(3);
    const token = await signBookingAccess(
      withBookingGrant([], id, NOW),
      SECRET,
    );
    const later = NOW + BOOKING_ACCESS_TTL_SECONDS;

    const read = await readBookingAccess(token, SECRET, later);
    expect(read).toEqual([]);
    expect(bookingAccessAllows(read, id, later)).toBe(false);
  });

  it("refreshes one booking without keeping expired or extra grants", () => {
    const grants: AccessGrant[] = [
      { id: bookingId(1), exp: NOW - 10 },
      { id: bookingId(2), exp: NOW + 50 },
    ];
    for (let n = 3; n <= 12; n += 1) {
      grants.push({ id: bookingId(n), exp: NOW + n });
    }

    const next = withBookingGrant(grants, bookingId(2), NOW, 100);

    expect(next[0]).toEqual({ id: bookingId(2), exp: NOW + 100 });
    expect(next).toHaveLength(BOOKING_ACCESS_LIMIT);
    expect(next.some((grant) => grant.id === bookingId(1))).toBe(false);
    expect(next.some((grant) => grant.exp <= NOW)).toBe(false);
  });

  it("refuses to grant a non-id", () => {
    expect(() => withBookingGrant([], "GRD-101", NOW)).toThrow("booking id");
  });
});
