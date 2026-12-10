import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import {
  BOOKING_ACCESS_TTL_SECONDS,
  bookingAccessAllows,
  readBookingAccess,
  signBookingAccess,
  withBookingGrant,
} from "@/lib/booking-access-token";
import { getSecretKey } from "@/lib/env";

export const BOOKING_ACCESS_COOKIE = "bustani_booking_access";

function currentSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

export async function grantBookingAccess(bookingId: string): Promise<void> {
  const jar = await cookies();
  const secret = getSecretKey();
  const now = currentSeconds();
  const current = await readBookingAccess(
    jar.get(BOOKING_ACCESS_COOKIE)?.value ?? "",
    secret,
    now,
  );
  const token = await signBookingAccess(
    withBookingGrant(current, bookingId, now),
    secret,
  );

  jar.set(BOOKING_ACCESS_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: BOOKING_ACCESS_TTL_SECONDS,
  });
}

export async function hasBookingAccess(bookingId: string): Promise<boolean> {
  const jar = await cookies();
  const token = jar.get(BOOKING_ACCESS_COOKIE)?.value;
  if (!token) return false;

  // Date.now() during prerender fails the build. connection() moves the
  // expiry check to the actual request, after the static shell.
  await connection();
  const now = currentSeconds();
  const grants = await readBookingAccess(token, getSecretKey(), now);
  return bookingAccessAllows(grants, bookingId, now);
}
