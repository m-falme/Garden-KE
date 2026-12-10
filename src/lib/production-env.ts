import {
  readDarajaCallbackUrl,
  readDarajaCredentials,
  readPaymentProviderName,
} from "@/lib/daraja/config";
import { isEmailAddress, LEGAL_FIELDS } from "@/lib/legal";

type EnvSource = {
  [key: string]: string | undefined;
};

const SECRET_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

function read(env: EnvSource, name: string): string {
  return env[name]?.trim() ?? "";
}

function isBareHttpsOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.username === "" &&
      url.password === "" &&
      url.pathname === "/" &&
      url.search === "" &&
      url.hash === ""
    );
  } catch {
    return false;
  }
}

function isPlaceholderHost(value: string): boolean {
  try {
    const host = new URL(value).hostname.toLowerCase();
    return host === "invalid" || host.endsWith(".invalid");
  } catch {
    return false;
  }
}

function decodeBase64Url(value: string): string | null {
  if (value === "" || value.length > 8192) return null;
  try {
    const padded =
      value.replace(/-/g, "+").replace(/_/g, "/") +
      "=".repeat((4 - (value.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

function legacyJwtRole(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const json = decodeBase64Url(parts[1] ?? "");
  if (json === null) return null;
  try {
    const payload: unknown = JSON.parse(json);
    if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
      return null;
    }
    if (!("role" in payload) || typeof payload.role !== "string") return null;
    return payload.role;
  } catch {
    return null;
  }
}

function pushCaught(problems: string[], readValue: () => void): void {
  try {
    readValue();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Daraja is not configured";
    const lines = message
      .split("\n")
      .map((line) => line.replace(/^- /, "").trim())
      .filter((line) => line !== "" && line !== "Daraja is not configured:");
    problems.push(...(lines.length > 0 ? lines : ["Daraja is not configured"]));
  }
}

/**
 * Problems that should stop a production server from booting.
 * Messages name the variable and the rule. They never include the value.
 */
export function productionEnvProblems(env: EnvSource): string[] {
  const problems: string[] = [];

  const siteUrl = read(env, "NEXT_PUBLIC_SITE_URL");
  if (!isBareHttpsOrigin(siteUrl) || isPlaceholderHost(siteUrl)) {
    problems.push(
      "NEXT_PUBLIC_SITE_URL must be an https origin with no path, query, or hash",
    );
  }

  const supabaseUrl = read(env, "NEXT_PUBLIC_SUPABASE_URL");
  if (!isBareHttpsOrigin(supabaseUrl) || isPlaceholderHost(supabaseUrl)) {
    problems.push(
      "NEXT_PUBLIC_SUPABASE_URL must be the https project address with no extra path",
    );
  }

  const publishable = read(env, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  const secret = read(env, "SUPABASE_SECRET_KEY");
  if (publishable === "") {
    problems.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing or empty");
  } else if (
    publishable.startsWith("sb_secret_") ||
    legacyJwtRole(publishable)?.toLowerCase() === "service_role"
  ) {
    problems.push(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be the publishable or anon key",
    );
  }
  if (secret === "") {
    problems.push("SUPABASE_SECRET_KEY is missing or empty");
  } else if (secret.startsWith("sb_publishable_")) {
    problems.push("SUPABASE_SECRET_KEY must be the secret key");
  }
  if (publishable !== "" && secret !== "" && publishable === secret) {
    problems.push(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY must be different keys",
    );
  }

  const emails = read(env, "ADMIN_EMAILS")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email !== "");
  if (emails.length === 0) {
    problems.push("ADMIN_EMAILS is missing or empty");
  } else if (emails.some((email) => !isEmailAddress(email))) {
    problems.push("ADMIN_EMAILS must be a comma-separated list of email addresses");
  }

  if (read(env, "ALLOW_SAMPLE_BOOKINGS").toLowerCase() === "true") {
    problems.push("ALLOW_SAMPLE_BOOKINGS must be unset in production");
  }

  const whatsapp = read(env, "NEXT_PUBLIC_SUPPORT_WHATSAPP");
  if (whatsapp !== "" && !/^\d{10,15}$/.test(whatsapp)) {
    problems.push("NEXT_PUBLIC_SUPPORT_WHATSAPP must be 10 to 15 digits");
  }

  for (const envName of Object.values(LEGAL_FIELDS)) {
    if (read(env, envName) === "") problems.push(`${envName} is missing or empty`);
  }
  const contact = read(env, "LEGAL_CONTACT_EMAIL");
  if (contact !== "" && !isEmailAddress(contact)) {
    problems.push("LEGAL_CONTACT_EMAIL must be an email address");
  }

  let provider: "simulated" | "mpesa_daraja" | null = null;
  try {
    provider = readPaymentProviderName(env);
  } catch {
    problems.push("PAYMENT_PROVIDER must be simulated or mpesa_daraja");
  }

  if (!SECRET_PATTERN.test(read(env, "CRON_SECRET"))) {
    problems.push(
      "CRON_SECRET must be 16 to 128 letters, digits, underscores, or hyphens",
    );
  }

  if (provider === "mpesa_daraja") {
    pushCaught(problems, () => readDarajaCredentials(env));
    pushCaught(problems, () => readDarajaCallbackUrl(env));
    if (
      read(env, "DARAJA_ENV") === "production" &&
      read(env, "DARAJA_SHORTCODE") === "174379"
    ) {
      problems.push(
        "DARAJA_SHORTCODE must not be the sandbox test shortcode when DARAJA_ENV is production",
      );
    }
  }

  return problems;
}

export function assertProductionEnv(env: EnvSource = process.env): void {
  if (env.NODE_ENV !== "production") return;
  const problems = productionEnvProblems(env);
  if (problems.length === 0) return;
  throw new Error(
    `Production environment is incomplete:\n${problems.map((problem) => `- ${problem}`).join("\n")}`,
  );
}
