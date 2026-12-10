import { assertAdminAllowlist } from "@/lib/env";

export function isAdminEmail(email: string): boolean {
  return assertAdminAllowlist().includes(email.trim().toLowerCase());
}
