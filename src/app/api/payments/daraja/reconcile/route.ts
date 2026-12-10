import { connection } from "next/server";
import { readCronSecret } from "@/lib/daraja/config";
import { secretEquals } from "@/lib/daraja/payload";
import { reconcileDarajaDeposits } from "@/services/daraja-db";
import { createAdminClient } from "@/lib/supabase/admin";

const NO_STORE = { "Cache-Control": "no-store" };

function authorized(request: Request): boolean {
  const expected = readCronSecret();
  if (!expected) return false;
  const header = request.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  return secretEquals(provided, expected);
}

// Vercel Cron calls GET with Authorization: Bearer CRON_SECRET.
export async function GET(request: Request) {
  await connection();
  if (!authorized(request)) {
    return Response.json({ ok: false }, { status: 401, headers: NO_STORE });
  }
  try {
    const result = await reconcileDarajaDeposits(createAdminClient());
    return Response.json(
      { ok: true, queried: result.queried, applied: result.applied },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error(
      "Daraja reconcile failed",
      error instanceof Error ? error.message : "unknown",
    );
    return Response.json({ ok: false }, { status: 500, headers: NO_STORE });
  }
}
