import { connection } from "next/server";
import { readCallbackSecret } from "@/lib/daraja/config";
import { secretEquals } from "@/lib/daraja/payload";
import { enforceRateLimit } from "@/lib/enforce-rate-limit";
import {
  RATE_LIMIT_MESSAGE,
  RATE_LIMITS,
  clientIpFromHeaders,
} from "@/lib/rate-limit";
import { handleDarajaCallback } from "@/services/daraja-callback";
import { settleDarajaEvent } from "@/services/daraja-db";
import { createAdminClient } from "@/lib/supabase/admin";

const NO_STORE = { "Cache-Control": "no-store" };

// Safaricom does not sign callbacks and does not send a browser Origin.
// This is a Route Handler, so Next's server-action origin check does not
// apply, and src/proxy.ts only matches /admin. The unguessable path segment
// is the authenticator. The booking-access cookie is not read.
export async function POST(
  request: Request,
  context: RouteContext<"/api/payments/daraja/callback/[secret]">,
) {
  await connection();
  const { secret } = await context.params;

  let expected: string | null = null;
  try {
    expected = readCallbackSecret();
  } catch {
    expected = null;
  }

  let payload: unknown = null;
  try {
    payload = await request.json();
  } catch {
    payload = null;
  }

  let rateLimited = false;
  if (expected && secretEquals(secret, expected)) {
    const decision = await enforceRateLimit(
      RATE_LIMITS.darajaCallback.scope,
      clientIpFromHeaders(request.headers),
      RATE_LIMITS.darajaCallback,
    );
    rateLimited = !decision.ok && decision.error === RATE_LIMIT_MESSAGE;
  }

  const result = await handleDarajaCallback({
    providedSecret: secret,
    expectedSecret: expected,
    payload,
    rateLimited,
    apply: async (event) => {
      await settleDarajaEvent(createAdminClient(), event);
    },
  });

  if (!result.body) {
    return new Response(null, { status: result.status, headers: NO_STORE });
  }
  return Response.json(result.body, { status: result.status, headers: NO_STORE });
}
