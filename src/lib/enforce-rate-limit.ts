import "server-only";
import { headers } from "next/headers";
import { getSecretKey } from "@/lib/env";
import {
  RATE_LIMIT_MESSAGE,
  RATE_LIMIT_UNAVAILABLE_MESSAGE,
  clientIpFromHeaders,
  rateLimitKey,
  type RateLimitRule,
} from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

export type RateLimitDecision =
  | { ok: true }
  | { ok: false; error: string };

export async function enforceRateLimit(
  scope: string,
  subject: string,
  rule: Pick<RateLimitRule, "limit" | "windowSeconds">,
): Promise<RateLimitDecision> {
  try {
    const key = await rateLimitKey(scope, subject, getSecretKey());
    const { data, error } = await createAdminClient().rpc("consume_rate_limit", {
      p_key: key,
      p_limit: rule.limit,
      p_window_seconds: rule.windowSeconds,
    });

    if (error || typeof data !== "boolean") {
      console.error(
        "Rate limit check failed",
        error?.message ?? "consume_rate_limit did not return a boolean",
      );
      return { ok: false, error: RATE_LIMIT_UNAVAILABLE_MESSAGE };
    }
    if (!data) {
      return { ok: false, error: RATE_LIMIT_MESSAGE };
    }
    return { ok: true };
  } catch (error) {
    console.error(
      "Rate limit check failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return { ok: false, error: RATE_LIMIT_UNAVAILABLE_MESSAGE };
  }
}

export async function enforceIpRateLimit(
  rule: RateLimitRule,
): Promise<RateLimitDecision> {
  const headerList = await headers();
  return enforceRateLimit(rule.scope, clientIpFromHeaders(headerList), rule);
}
