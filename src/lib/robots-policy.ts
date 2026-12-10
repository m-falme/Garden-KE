import type { MetadataRoute } from "next";

/**
 * Prefixes a production robots.txt refuses. `/api` covers Daraja callbacks
 * (`/api/payments/daraja/callback/<token>`) and the reconcile route.
 * `/bookings` and `/request-sent` cover status pages and their ids.
 */
export const PRODUCTION_DISALLOW = [
  "/admin",
  "/api",
  "/bookings",
  "/request-sent",
] as const;

export type RobotsPathRule = {
  allow?: string | string[];
  disallow?: string | string[];
};

function ruleList(
  value: string | string[] | undefined,
): readonly string[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  if (prefix === "/") return true;
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Longest matching directive wins, which is how Google reads Allow and
 * Disallow together. `Disallow: /` blocks every path.
 */
export function isDisallowed(pathname: string, rule: RobotsPathRule): boolean {
  const allows = ruleList(rule.allow);
  const disallows = ruleList(rule.disallow);

  let winner: { kind: "allow" | "disallow"; length: number } | null = null;

  for (const prefix of allows) {
    if (!matchesPrefix(pathname, prefix)) continue;
    if (winner === null || prefix.length > winner.length) {
      winner = { kind: "allow", length: prefix.length };
    }
  }
  for (const prefix of disallows) {
    if (!matchesPrefix(pathname, prefix)) continue;
    if (winner === null || prefix.length >= winner.length) {
      winner = { kind: "disallow", length: prefix.length };
    }
  }

  return winner?.kind === "disallow";
}

export function robotsRules(
  vercelEnv: string | undefined,
): MetadataRoute.Robots["rules"] {
  if (vercelEnv?.trim() !== "production") {
    return { userAgent: "*", disallow: "/" };
  }

  return {
    userAgent: "*",
    allow: "/",
    disallow: [...PRODUCTION_DISALLOW],
  };
}
