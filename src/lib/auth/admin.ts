import "server-only";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { isAdminEmail } from "@/lib/auth/allowlist";
import { assertAdminAllowlist } from "@/lib/env";
import { createSessionClient } from "@/lib/supabase/server";

export { isAdminEmail };

export async function requireAdmin() {
  // Bail out of prerender before the allowlist check. An empty ADMIN_EMAILS
  // still throws on the real request, and the CI build can stay a placeholder.
  await connection();
  assertAdminAllowlist();

  const supabase = await createSessionClient();
  const { data, error } = await supabase.auth.getUser();
  const user = data.user;

  if (error || !user?.email || !isAdminEmail(user.email)) {
    redirect("/admin/login");
  }

  return { id: user.id, email: user.email };
}