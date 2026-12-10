import { NextResponse, type NextRequest } from "next/server";
import { isAdminEmail } from "@/lib/auth/allowlist";
import { assertAdminAllowlist } from "@/lib/env";
import { updateSession } from "@/lib/supabase/update-session";

function redirectWithSession(
  request: NextRequest,
  pathname: string,
  session: NextResponse,
) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  const redirectResponse = NextResponse.redirect(url);
  for (const cookie of session.cookies.getAll()) {
    redirectResponse.cookies.set(cookie);
  }
  return redirectResponse;
}

export async function proxy(request: NextRequest) {
  assertAdminAllowlist();

  const { response, userEmail } = await updateSession(request);
  const onLogin = request.nextUrl.pathname === "/admin/login";
  const allowed = userEmail !== null && isAdminEmail(userEmail);

  if (onLogin && allowed) {
    return redirectWithSession(request, "/admin", response);
  }
  if (!onLogin && !allowed) {
    return redirectWithSession(request, "/admin/login", response);
  }
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
