import { PHASE_PRODUCTION_BUILD } from "next/constants";

/**
 * Fail a production server boot when required settings are missing.
 * `next build` also runs with NODE_ENV=production, including CI, so the
 * build phase is skipped. Values are never written to the error.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) return;
  if (process.env.NODE_ENV !== "production") return;

  const { assertProductionEnv } = await import("@/lib/production-env");
  assertProductionEnv();
}
