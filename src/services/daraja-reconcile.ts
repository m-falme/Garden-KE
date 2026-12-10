import { DARAJA_QUERY_MIN_AGE_MS } from "@/lib/daraja/config";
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

export async function reconcileDarajaPayments(deps: {
  listStalePending: () => Promise<readonly { checkoutRequestId: string }[]>;
  listUnfinished: () => Promise<
    readonly { checkoutRequestId: string; event: DarajaEvent }[]
  >;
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
    queried += 1;
    const snapshot = await deps.query(row.checkoutRequestId);
    if ("error" in snapshot || snapshot.pending) continue;
    await deps.apply(snapshot.event);
    applied += 1;
  }

  return { queried, applied };
}
