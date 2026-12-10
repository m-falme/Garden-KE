import { describe, expect, it } from "vitest";
import {
  assertProductionEnv,
  productionEnvProblems,
} from "@/lib/production-env";

const SECRET = "sb_secret_do_not_print_this_value";
const PASSKEY = "passkey-do-not-print-this-value";

const PRODUCTION = {
  NODE_ENV: "production",
  NEXT_PUBLIC_SITE_URL: "https://bustani.example.com",
  NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_public",
  SUPABASE_SECRET_KEY: SECRET,
  ADMIN_EMAILS: "owner@example.com",
  CRON_SECRET: "cron-secret-value1",
  LEGAL_ENTITY_NAME: "Example Gardens Ltd",
  LEGAL_CONTACT_EMAIL: "hello@example.com",
  LEGAL_PHYSICAL_ADDRESS: "Nairobi",
  LEGAL_DATA_PROTECTION_CONTACT: "privacy@example.com",
  PAYMENT_PROVIDER: "simulated",
};

const MPESA = {
  ...PRODUCTION,
  PAYMENT_PROVIDER: "mpesa_daraja",
  DARAJA_ENV: "production",
  DARAJA_CONSUMER_KEY: "consumer-key",
  DARAJA_CONSUMER_SECRET: "consumer-secret-value",
  DARAJA_SHORTCODE: "600000",
  DARAJA_PASSKEY: PASSKEY,
  DARAJA_CALLBACK_BASE_URL: "https://bustani.example.com",
  DARAJA_CALLBACK_SECRET: "callback-secret-value",
};

describe("production environment", () => {
  it("accepts a complete simulated production setup", () => {
    expect(productionEnvProblems(PRODUCTION)).toEqual([]);
  });

  it("accepts Daraja production settings without echoing secrets", () => {
    expect(productionEnvProblems(MPESA)).toEqual([]);
  });

  it("names every missing requirement and does not include secret values", () => {
    const problems = productionEnvProblems({
      NODE_ENV: "production",
      NEXT_PUBLIC_SITE_URL: "https://user:s3cret-password@evil.example/admin",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.invalid",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: SECRET,
      SUPABASE_SECRET_KEY: "",
      ADMIN_EMAILS: "",
      ALLOW_SAMPLE_BOOKINGS: "true",
      NEXT_PUBLIC_SUPPORT_WHATSAPP: "0712",
      PAYMENT_PROVIDER: "mpesa_daraja",
      DARAJA_ENV: "production",
      DARAJA_SHORTCODE: "174379",
      DARAJA_PASSKEY: PASSKEY,
      CRON_SECRET: "short",
    });
    const text = problems.join("\n");

    expect(text).toContain("NEXT_PUBLIC_SITE_URL");
    expect(text).toContain("NEXT_PUBLIC_SUPABASE_URL");
    expect(text).toContain("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
    expect(text).toContain("SUPABASE_SECRET_KEY");
    expect(text).toContain("ADMIN_EMAILS");
    expect(text).toContain("ALLOW_SAMPLE_BOOKINGS");
    expect(text).toContain("NEXT_PUBLIC_SUPPORT_WHATSAPP");
    expect(text).toContain("LEGAL_ENTITY_NAME");
    expect(text).toContain("LEGAL_CONTACT_EMAIL");
    expect(text).toContain("LEGAL_PHYSICAL_ADDRESS");
    expect(text).toContain("LEGAL_DATA_PROTECTION_CONTACT");
    expect(text).toContain("CRON_SECRET");
    expect(text).toContain("DARAJA_CONSUMER_KEY");
    expect(text).toContain("DARAJA_SHORTCODE");
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain(PASSKEY);
    expect(text).not.toContain("s3cret-password");
    expect(text).not.toContain("174379");
  });

  it("does not boot production when a requirement is missing", () => {
    expect(() => assertProductionEnv({ NODE_ENV: "production" })).toThrow(
      /Production environment is incomplete[\s\S]*NEXT_PUBLIC_SITE_URL/,
    );
    expect(() =>
      assertProductionEnv({ ...PRODUCTION, NODE_ENV: "development" }),
    ).not.toThrow();
    expect(() => assertProductionEnv(PRODUCTION)).not.toThrow();
  });

  it("still requires an https callback in production and not in development", () => {
    const withoutCallback: Record<string, string> = { ...MPESA };
    delete withoutCallback.DARAJA_CALLBACK_BASE_URL;
    delete withoutCallback.DARAJA_CALLBACK_SECRET;
    expect(productionEnvProblems(withoutCallback).join("\n")).toContain(
      "DARAJA_CALLBACK_BASE_URL",
    );
    expect(
      productionEnvProblems({
        ...withoutCallback,
        NODE_ENV: "development",
        DARAJA_ENV: "sandbox",
        DARAJA_SHORTCODE: "174379",
      }).join("\n"),
    ).not.toContain("DARAJA_CALLBACK_BASE_URL");
    expect(
      productionEnvProblems({
        ...MPESA,
        DARAJA_CALLBACK_BASE_URL: "http://localhost:3000",
      }).join("\n"),
    ).toContain("https");
  });

  it("rejects the sandbox shortcode only for the live Daraja environment", () => {
    expect(
      productionEnvProblems({ ...MPESA, DARAJA_SHORTCODE: "174379" }).join("\n"),
    ).toContain("DARAJA_SHORTCODE");
    expect(
      productionEnvProblems({
        ...MPESA,
        DARAJA_ENV: "sandbox",
        DARAJA_SHORTCODE: "174379",
      }),
    ).toEqual([]);
  });
});
