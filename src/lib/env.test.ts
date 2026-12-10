import { afterEach, describe, expect, it, vi } from "vitest";

const VALID = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  SUPABASE_SECRET_KEY: "sb_secret_test",
  ADMIN_EMAILS: "Admin@Example.com, second@example.com ,,",
};

function useEnv(overrides: Record<string, string> = {}): void {
  for (const [name, value] of Object.entries({ ...VALID, ...overrides })) {
    vi.stubEnv(name, value);
  }
}

async function loadEnv() {
  vi.resetModules();
  return import("@/lib/env");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("environment settings", () => {
  it("reads valid settings", async () => {
    useEnv();
    const env = await loadEnv();

    expect(env.publicEnv.supabaseUrl).toBe("https://abcd.supabase.co");
    expect(env.getSecretKey()).toBe("sb_secret_test");
    expect(env.hasLivePublicSupabase()).toBe(true);
  });

  it("treats a reserved .invalid host as no live database", async () => {
    useEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://example.invalid" });
    const env = await loadEnv();

    expect(env.hasLivePublicSupabase()).toBe(false);
  });

  it("treats a local Supabase URL as live", async () => {
    useEnv({ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" });
    const env = await loadEnv();

    expect(env.hasLivePublicSupabase()).toBe(true);
  });

  it("treats missing public settings as no live database", async () => {
    useEnv();
    const env = await loadEnv();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");

    expect(env.hasLivePublicSupabase()).toBe(false);
  });

  it("trims stray spaces from values", async () => {
    useEnv({ NEXT_PUBLIC_SUPABASE_URL: "  https://abcd.supabase.co  " });
    const env = await loadEnv();

    expect(env.publicEnv.supabaseUrl).toBe("https://abcd.supabase.co");
  });

  it("rejects a project address with an extra path", async () => {
    useEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co/rest/v1" });

    await expect(loadEnv()).rejects.toThrow("must be just the project address");
  });

  it("reports every problem at once", async () => {
    useEnv({
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
    });

    await expect(loadEnv()).rejects.toThrow(
      /NEXT_PUBLIC_SUPABASE_URL is missing[\s\S]*NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing/,
    );
  });

  it("refuses a secret key placed in a public setting", async () => {
    useEnv({ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_oops" });

    await expect(loadEnv()).rejects.toThrow("SECRET key");
  });

  it("refuses a legacy service_role JWT in a public setting", async () => {
    useEnv({
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: unsignedJwt({
        role: "service_role",
        iss: "supabase",
      }),
    });

    await expect(loadEnv()).rejects.toThrow("service_role");
  });

  it("accepts a legacy anon JWT as the public key", async () => {
    const anonKey = unsignedJwt({ role: "anon", iss: "supabase" });
    useEnv({ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: anonKey });
    const env = await loadEnv();

    expect(env.publicEnv.supabasePublishableKey).toBe(anonKey);
  });

  it("accepts a legacy service_role JWT as the secret key", async () => {
    const secret = unsignedJwt({ role: "service_role", iss: "supabase" });
    useEnv({ SUPABASE_SECRET_KEY: secret });
    const env = await loadEnv();

    expect(env.getSecretKey()).toBe(secret);
  });

  it("ignores a public key that is not a service_role JWT", async () => {
    useEnv({ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "aaa.@@@.ccc" });
    const env = await loadEnv();

    expect(env.publicEnv.supabasePublishableKey).toBe("aaa.@@@.ccc");
  });

  it("complains when the secret key is missing", async () => {
    useEnv({ SUPABASE_SECRET_KEY: "" });
    const env = await loadEnv();

    expect(() => env.getSecretKey()).toThrow("SUPABASE_SECRET_KEY");
  });

  it("complains when the secret key is really the publishable key", async () => {
    useEnv({ SUPABASE_SECRET_KEY: "sb_publishable_oops" });
    const env = await loadEnv();

    expect(() => env.getSecretKey()).toThrow("publishable key");
  });

  it("tidies the list of admin emails", async () => {
    useEnv();
    const env = await loadEnv();

    expect(env.getAdminEmails()).toEqual([
      "admin@example.com",
      "second@example.com",
    ]);
  });

  it("treats a missing list as nobody being an admin", async () => {
    useEnv({ ADMIN_EMAILS: "" });
    const env = await loadEnv();

    expect(env.getAdminEmails()).toEqual([]);
  });

  it("fails loudly when the admin allowlist is empty", async () => {
    useEnv({ ADMIN_EMAILS: " , " });
    const env = await loadEnv();

    expect(() => env.assertAdminAllowlist()).toThrow("ADMIN_EMAILS is empty");
  });

  it("returns the tidy allowlist when it is set", async () => {
    useEnv();
    const env = await loadEnv();

    expect(env.assertAdminAllowlist()).toEqual([
      "admin@example.com",
      "second@example.com",
    ]);
  });
});

function unsignedJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" }),
  ).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.signature`;
}