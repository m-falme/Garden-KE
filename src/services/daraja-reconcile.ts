import { DARAJA_QUERY_MIN_AGE_MS } from "@/lib/daraja/config";
import { isCheckoutRequestId } from "@/lib/daraja/phone";
import type { DarajaEvent } from "@/lib/daraja/payload";

export function isStaleDarajaPending(
  createdAtMs: number,
  nowMs: number,
  minAgeMs: number = DARAJA_QUERY_MIN_AGE_MS,
): boolean {
  return Number.isFinite(createdAtMs) && nowMs - createdAtMs >= minAgeMs;
}

export type QuerySnapshot =
  | { pending: true }
  | { pending: false; event: DarajaEvent }
  | { error: string };

export type DarajaPromptRow = {
  bookingId: string;
  paymentId: string;
  checkoutRequestId: string | null;
  createdAtMs: number;
};

/**
 * Pending STK prompts old enough to ask Daraja about.
 * Pass a booking id to limit this to the booking the guest is looking at.
 */
export function pendingDarajaPrompts(
  rows: readonly DarajaPromptRow[],
  nowMs: number,
  bookingId?: string,
): { paymentId: string; checkoutRequestId: string }[] {
  return rows.flatMap((row) => {
    if (bookingId !== undefined && row.bookingId !== bookingId) return [];
    const checkoutRequestId = row.checkoutRequestId;
    if (!checkoutRequestId || !isCheckoutRequestId(checkoutRequestId)) return [];
    if (!isStaleDarajaPending(row.createdAtMs, nowMs)) return [];
    return [{ paymentId: row.paymentId, checkoutRequestId }];
  });
}

export async function reconcileDarajaPayments(deps: {
  listStalePending: () => Promise<
    readonly { paymentId: string; checkoutRequestId: string }[]
  >;
  listUnfinished: () => Promise<
    readonly { checkoutRequestId: string; event: DarajaEvent }[]
  >;
  /**
   * Atomic per-payment claim. False means this payment was queried
   * recently, or it is no longer a pending STK prompt. True means the
   * caller may ask Daraja now.
   */
  reserveQuery: (paymentId: string) => Promise<boolean>;
  query: (checkoutRequestId: string) => Promise<QuerySnapshot>;
  apply: (event: DarajaEvent) => Promise<void>;
}): Promise<{ queried: number; applied: number }> {
  let queried = 0;
  let applied = 0;

  for (const row of await deps.listUnfinished()) {
    await deps.apply(row.event);
    applied += 1;
  }

  for (const row of await deps.listStalePending()) {
    if (!(await deps.reserveQuery(row.paymentId))) continue;
    queried += 1;
    const snapshot = await deps.query(row.checkoutRequestId);
    if ("error" in snapshot || snapshot.pending) continue;
    await deps.apply(snapshot.event);
    applied += 1;
  }

  return { queried, applied };
}

/**
 * Guest booking page and its status poll. Holds are expired even when the
 * Daraja call fails, so a slow Safaricom response cannot keep a lapsed hold.
 */
export async function reconcileViewedBooking(deps: {
  bookingId: string;
  expireHolds: () => Promise<void>;
  reconcileBooking: (bookingId: string) => Promise<unknown>;
  log?: (message: string) => void;
}): Promise<void> {
  await deps.expireHolds();
  try {
    await deps.reconcileBooking(deps.bookingId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    if (deps.log) deps.log(message);
    else console.error("Daraja reconcile failed", message);
  }
}

/** Daily cron. Hold expiry and the Daraja sweep both have to succeed. */
export async function reconcileDailyPayments(deps: {
  expireHolds: () => Promise<void>;
  reconcilePending: () => Promise<{ queried: number; applied: number }>;
}): Promise<{ queried: number; applied: number }> {
  await deps.expireHolds();
  return deps.reconcilePending();
}
