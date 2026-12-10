import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  "supabase/migrations/20261210230000_daraja_query_throttle.sql",
  "utf8",
).toLowerCase();

describe("Daraja query throttle migration", () => {
  it("adds the column and a locked, service-role-only claim", () => {
    expect(sql).toContain("add column if not exists daraja_queried_at");
    expect(sql).toContain("security definer");
    expect(sql).toContain("set search_path = ''");
    expect(sql).toContain(
      "revoke all on function public.claim_daraja_query(uuid, integer) from public, anon, authenticated",
    );
    expect(sql).toContain(
      "grant execute on function public.claim_daraja_query(uuid, integer) to service_role",
    );
    expect(sql).not.toContain("create policy");
  });
});
