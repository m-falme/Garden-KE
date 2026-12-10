import "server-only";
import { redirect } from "next/navigation";
import { isAdminEmail } from "@/lib/auth/allowlist";
import { assertAdminAllowlist } from "@/lib/env";
import { createSessionClient } from "@/lib/supabase/server";

export { isAdminEmail };

export async function requireAdmin() {
  assertAdminAllowlist();

  const supabase = await createSessionClient();
  const { data, error } = await supabase.auth.getUser();
  const user = data.user;

  if (error || !user?.email || !isAdminEmail(user.email)) {
    redirect("/admin/login");
  }

  return { id: user.id, email: user.email };
}