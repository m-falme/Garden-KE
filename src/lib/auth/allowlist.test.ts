import { afterEach, describe, expect, it, vi } from "vitest";

const VALID = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  SUPABASE_SECRET_KEY: "sb_secret_test",
  ADMIN_EMAILS: "Admin@Example.com",
};

function useEnv(overrides: Record<string, string> = {}): void {
  for (const [name, value] of Object.entries({ ...VALID, ...overrides })) {
    vi.stubEnv(name, value);
  }
}

async function loadAllowlist() {
  vi.resetModules();
  return import("@/lib/auth/allowlist");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("admin allowlist", () => {
  it("matches an email without caring about case or surrounding spaces", async () => {
    useEnv();
    const { isAdminEmail } = await loadAllowlist();

    expect(isAdminEmail("  admin@example.com ")).toBe(true);
  });

  it("rejects an email that is not on the list", async () => {
    useEnv();
    const { isAdminEmail } = await loadAllowlist();

    expect(isAdminEmail("guest@example.com")).toBe(false);
  });

  it("throws instead of treating an empty list as a locked door", async () => {
    useEnv({ ADMIN_EMAILS: "" });
    const { isAdminEmail } = await loadAllowlist();

    expect(() => isAdminEmail("admin@example.com")).toThrow(
      "ADMIN_EMAILS is empty",
    );
  });
});
