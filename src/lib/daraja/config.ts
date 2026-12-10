import type { PaymentPromptMode } from "@/lib/payment-copy";
import type { PaymentProviderName } from "@/services/payment.service";

export type { PaymentPromptMode };

type EnvSource = {
  [key: string]: string | undefined;
};

export const DARAJA_MAX_AMOUNT_KES = 250_000;
export const DARAJA_QUERY_MIN_AGE_MS = 120_000;
/** Minimum gap between Daraja STK Queries for one payment. */
export const DARAJA_QUERY_INTERVAL_SECONDS = 25;

const SECRET_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

export function readPaymentProviderName(
  env: EnvSource = process.env,
): PaymentProviderName {
  const raw = env.PAYMENT_PROVIDER?.trim() || "simulated";
  if (raw === "simulated" || raw === "mpesa_daraja") return raw;
  throw new Error("PAYMENT_PROVIDER must be simulated or mpesa_daraja");
}

export function mpesaPaymentsEnabled(env: EnvSource = process.env): boolean {
  try {
    return readPaymentProviderName(env) === "mpesa_daraja";
  } catch {
    return false;
  }
}

export function darajaOrigin(environment: string): string {
  if (environment === "production") return "https://api.safaricom.co.ke";
  if (environment === "sandbox") return "https://sandbox.safaricom.co.ke";
  throw new Error("DARAJA_ENV must be sandbox or production");
}

export function darajaCallbackPath(secret: string): string {
  return `/api/payments/daraja/callback/${secret}`;
}

/**
 * Placeholder CallBackURL sent only when development or test skips the
 * callback. Safaricom accepts this public https URL. A localhost host is
 * rejected with "Bad Request - Invalid CallBackURL". example.com is a
 * reserved IANA domain that receives nothing, so the URL is a placeholder
 * and not a live callback. The booking page settles the payment with STK
 * Query (reconcile-on-view). Production does not use this value.
 */
export const LOCAL_DEV_STK_CALLBACK_URL =
  "https://example.com/api/payments/daraja/callback/local";

export function paymentPromptMode(env: EnvSource = process.env): PaymentPromptMode {
  let provider: PaymentProviderName;
  try {
    provider = readPaymentProviderName(env);
  } catch {
    return "simulated";
  }
  if (provider !== "mpesa_daraja") return "simulated";
  const environment = env.DARAJA_ENV?.trim() || "sandbox";
  if (environment === "production") return "live";
  if (environment === "sandbox") return "sandbox";
  return "live";
}

function isLocalHttpOrigin(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  const host = url.hostname.toLowerCase();
  return (
    url.protocol === "http:" &&
    (host === "localhost" || host === "127.0.0.1") &&
    url.username === "" &&
    url.password === "" &&
    url.pathname === "/" &&
    url.search === "" &&
    url.hash === ""
  );
}

/**
 * Development and test may omit the public callback, or set http://localhost
 * (any port). Production always requires a public https origin.
 */
export function darajaCallbackSkipped(env: EnvSource): boolean {
  const nodeEnv = env.NODE_ENV?.trim() ?? "";
  if (nodeEnv === "" || nodeEnv === "production") return false;
  const base = env.DARAJA_CALLBACK_BASE_URL?.trim() ?? "";
  return base === "" || isLocalHttpOrigin(base);
}

export function darajaCallbackUrl(base: string, secret: string): string {
  if (!SECRET_PATTERN.test(secret)) {
    throw new Error(
      "DARAJA_CALLBACK_SECRET must be 16 to 128 letters, digits, underscores, or hyphens",
    );
  }
  let origin: URL;
  try {
    origin = new URL(base);
  } catch {
    throw new Error("DARAJA_CALLBACK_BASE_URL must be an https address");
  }
  if (origin.protocol !== "https:") {
    throw new Error("DARAJA_CALLBACK_BASE_URL must be https");
  }
  if (origin.username || origin.password || origin.search || origin.hash) {
    throw new Error("DARAJA_CALLBACK_BASE_URL must be just the https origin");
  }
  const url = new URL(darajaCallbackPath(secret), origin.origin);
  if (url.toString().length > 500) {
    throw new Error("The Daraja callback URL is too long");
  }
  return url.toString();
}

export type DarajaCredentials = {
  environment: "sandbox" | "production";
  origin: string;
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  passkey: string;
};

function readText(name: string, value: string | undefined, problems: string[]): string {
  const text = value?.trim() ?? "";
  if (text === "") problems.push(`${name} is missing or empty`);
  return text;
}

export function readDarajaCredentials(
  env: EnvSource = process.env,
): DarajaCredentials {
  const problems: string[] = [];
  const environment = env.DARAJA_ENV?.trim() || "sandbox";
  if (environment !== "sandbox" && environment !== "production") {
    problems.push("DARAJA_ENV must be sandbox or production");
  }
  const consumerKey = readText("DARAJA_CONSUMER_KEY", env.DARAJA_CONSUMER_KEY, problems);
  const consumerSecret = readText(
    "DARAJA_CONSUMER_SECRET",
    env.DARAJA_CONSUMER_SECRET,
    problems,
  );
  const shortcode = readText("DARAJA_SHORTCODE", env.DARAJA_SHORTCODE, problems);
  const passkey = readText("DARAJA_PASSKEY", env.DARAJA_PASSKEY, problems);
  if (shortcode !== "" && !/^\d{5,7}$/.test(shortcode)) {
    problems.push("DARAJA_SHORTCODE must be 5 to 7 digits");
  }
  if (problems.length > 0) {
    throw new Error(
      `Daraja is not configured:\n${problems.map((problem) => `- ${problem}`).join("\n")}`,
    );
  }
  const resolved = environment === "production" ? "production" : "sandbox";
  return {
    environment: resolved,
    origin: darajaOrigin(resolved),
    consumerKey,
    consumerSecret,
    shortcode,
    passkey,
  };
}

export function readDarajaCallbackUrl(env: EnvSource = process.env): string {
  if (darajaCallbackSkipped(env)) return LOCAL_DEV_STK_CALLBACK_URL;
  const base = env.DARAJA_CALLBACK_BASE_URL?.trim() ?? "";
  const secret = env.DARAJA_CALLBACK_SECRET?.trim() ?? "";
  if (base === "") {
    throw new Error("Daraja is not configured:\n- DARAJA_CALLBACK_BASE_URL is missing or empty");
  }
  return darajaCallbackUrl(base, secret);
}

export function readCallbackSecret(env: EnvSource = process.env): string {
  const secret = env.DARAJA_CALLBACK_SECRET?.trim() ?? "";
  if (!SECRET_PATTERN.test(secret)) {
    throw new Error(
      "DARAJA_CALLBACK_SECRET is missing or not a URL-safe token",
    );
  }
  return secret;
}

export function readCronSecret(env: EnvSource = process.env): string | null {
  const secret = env.CRON_SECRET?.trim() ?? "";
  if (!SECRET_PATTERN.test(secret)) return null;
  return secret;
}
