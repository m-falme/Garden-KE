import { z } from "zod";
import {
  DARAJA_MAX_AMOUNT_KES,
  readDarajaCallbackUrl,
  readDarajaCredentials,
  type DarajaCredentials,
} from "@/lib/daraja/config";
import { darajaAccountReference, toDarajaParty } from "@/lib/daraja/phone";
import {
  coerceResultCode,
  isProcessingResultCode,
  isStillProcessingMessage,
  redactDarajaPayload,
} from "@/lib/daraja/payload";
import { stkPushBody, stkQueryBody } from "@/lib/daraja/request";

const TOKEN_SKEW_MS = 60_000;
const DEFAULT_TIMEOUT_MS = 12_000;

const tokenSchema = z.object({
  access_token: z.string().min(1).max(4096),
  expires_in: z.union([z.string(), z.number()]),
});

const pushSchema = z.object({
  MerchantRequestID: z.string().max(80).optional(),
  CheckoutRequestID: z.string().min(10).max(80).optional(),
  ResponseCode: z.string().max(20).optional(),
  ResponseDescription: z.string().max(300).optional(),
  CustomerMessage: z.string().max(300).optional(),
  errorCode: z.string().max(40).optional(),
  errorMessage: z.string().max(300).optional(),
});

export type DarajaHttp = (url: string, init: RequestInit) => Promise<Response>;

export type StkPushResult =
  | {
      ok: true;
      checkoutRequestId: string;
      merchantRequestId: string | null;
      customerMessage: string | null;
      raw: Record<string, unknown>;
    }
  | { ok: false; error: string; raw?: Record<string, unknown> };

export type StkQueryResult =
  | { ok: true; pending: true; raw: Record<string, unknown> }
  | {
      ok: true;
      pending: false;
      resultCode: number;
      resultDesc: string;
      raw: Record<string, unknown>;
    }
  | { ok: false; error: string };

export type DarajaClient = {
  stkPush(input: {
    amountKes: number;
    phone: string;
    accountReference: string;
  }): Promise<StkPushResult>;
  stkQuery(checkoutRequestId: string): Promise<StkQueryResult>;
};

type ClientOptions = {
  http?: DarajaHttp;
  now?: () => Date;
  env?: { [key: string]: string | undefined };
  timeoutMs?: number;
};

function safeMessage(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (text === "" || text.length > 160) return null;
  if (!/^[\w .,'():-]+$/.test(text)) return null;
  return text;
}

function logFailure(event: string, status: number, errorCode: string | null): void {
  console.info(
    JSON.stringify({
      source: "daraja",
      event,
      status,
      ...(errorCode ? { errorCode } : {}),
    }),
  );
}

function asRecord(value: unknown): Record<string, unknown> {
  const redacted = redactDarajaPayload(value);
  if (!redacted || typeof redacted !== "object" || Array.isArray(redacted)) {
    return {};
  }
  return redacted as Record<string, unknown>;
}

export function createDarajaClient(options: ClientOptions = {}): DarajaClient {
  const http = options.http ?? fetch;
  const now = options.now ?? (() => new Date());
  const env = options.env ?? process.env;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let cached: { token: string; refreshAtMs: number } | null = null;

  async function send(url: string, init: RequestInit): Promise<Response> {
    try {
      return await http(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      if (name === "TimeoutError" || name === "AbortError") {
        throw new Error("M-Pesa did not respond in time.");
      }
      throw new Error("M-Pesa could not be reached.");
    }
  }

  async function readJson(response: Response): Promise<unknown> {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }

  async function accessToken(credentials: DarajaCredentials): Promise<string> {
    const current = now().getTime();
    if (cached && cached.refreshAtMs > current) return cached.token;

    const basic = Buffer.from(
      `${credentials.consumerKey}:${credentials.consumerSecret}`,
      "utf8",
    ).toString("base64");
    const response = await send(
      `${credentials.origin}/oauth/v1/generate?grant_type=client_credentials`,
      {
        method: "GET",
        headers: {
          Authorization: `Basic ${basic}`,
          Accept: "application/json",
        },
      },
    );
    const body = await readJson(response);
    const parsed = tokenSchema.safeParse(body);
    if (!response.ok || !parsed.success) {
      const errorCode =
        body && typeof body === "object" && "errorCode" in body &&
        typeof body.errorCode === "string" &&
        /^[A-Za-z0-9._-]{1,40}$/.test(body.errorCode)
          ? body.errorCode
          : null;
      logFailure("oauth_failed", response.status, errorCode);
      throw new Error("M-Pesa did not issue an access token.");
    }
    const expiresIn = Number(parsed.data.expires_in);
    const lifetimeMs = Number.isFinite(expiresIn) ? expiresIn * 1000 : 0;
    cached = {
      token: parsed.data.access_token,
      refreshAtMs: current + Math.max(0, lifetimeMs - TOKEN_SKEW_MS),
    };
    return parsed.data.access_token;
  }

  return {
    async stkPush(input) {
      if (!Number.isInteger(input.amountKes) || input.amountKes < 1) {
        return { ok: false, error: "Deposit amount must be a whole number of shillings." };
      }
      if (input.amountKes > DARAJA_MAX_AMOUNT_KES) {
        return {
          ok: false,
          error: `M-Pesa prompts are limited to KES ${DARAJA_MAX_AMOUNT_KES.toLocaleString("en-KE")}. The team will arrange this deposit.`,
        };
      }
      const party = toDarajaParty(input.phone);
      if (!party) {
        return { ok: false, error: "Enter a Safaricom number, like 0712 345 678." };
      }

      let credentials: DarajaCredentials;
      let callbackUrl: string;
      try {
        credentials = readDarajaCredentials(env);
        callbackUrl = readDarajaCallbackUrl(env);
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : "M-Pesa is not configured.",
        };
      }

      try {
        const token = await accessToken(credentials);
        const body = stkPushBody({
          shortcode: credentials.shortcode,
          passkey: credentials.passkey,
          now: now(),
          amountKes: input.amountKes,
          party,
          callbackUrl,
          accountReference: darajaAccountReference(input.accountReference),
        });
        const response = await send(
          `${credentials.origin}/mpesa/stkpush/v1/processrequest`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify(body),
          },
        );
        const json = await readJson(response);
        const parsed = pushSchema.safeParse(json);
        if (!response.ok || !parsed.success || parsed.data.ResponseCode !== "0") {
          logFailure(
            "stk_push_failed",
            response.status,
            parsed.success ? parsed.data.errorCode ?? null : null,
          );
          return {
            ok: false,
            error:
              (parsed.success ? safeMessage(parsed.data.errorMessage) : null) ??
              (parsed.success ? safeMessage(parsed.data.CustomerMessage) : null) ??
              "M-Pesa did not accept the payment.",
            raw: asRecord(json),
          };
        }
        const checkoutRequestId = parsed.data.CheckoutRequestID;
        if (!checkoutRequestId || !/^[A-Za-z0-9_-]{10,80}$/.test(checkoutRequestId)) {
          return { ok: false, error: "M-Pesa returned an unexpected response." };
        }
        return {
          ok: true,
          checkoutRequestId,
          merchantRequestId: parsed.data.MerchantRequestID ?? null,
          customerMessage: safeMessage(parsed.data.CustomerMessage),
          raw: asRecord(json),
        };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : "M-Pesa could not be reached.",
        };
      }
    },

    async stkQuery(checkoutRequestId) {
      if (!/^[A-Za-z0-9_-]{10,80}$/.test(checkoutRequestId)) {
        return { ok: false, error: "This payment has no M-Pesa request to check." };
      }
      let credentials: DarajaCredentials;
      try {
        credentials = readDarajaCredentials(env);
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : "M-Pesa is not configured.",
        };
      }

      try {
        const token = await accessToken(credentials);
        const body = stkQueryBody({
          shortcode: credentials.shortcode,
          passkey: credentials.passkey,
          now: now(),
          checkoutRequestId,
        });
        const response = await send(
          `${credentials.origin}/mpesa/stkpushquery/v1/query`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify(body),
          },
        );
        const json = await readJson(response);
        const record = json && typeof json === "object" ? (json as Record<string, unknown>) : null;
        const errorMessage = record && "errorMessage" in record ? record.errorMessage : null;
        if (isStillProcessingMessage(errorMessage)) {
          return { ok: true, pending: true, raw: asRecord(json) };
        }
        const resultCode = coerceResultCode(record?.ResultCode);
        if (resultCode !== null && isProcessingResultCode(resultCode)) {
          return { ok: true, pending: true, raw: asRecord(json) };
        }
        if (!response.ok || resultCode === null) {
          logFailure(
            "stk_query_failed",
            response.status,
            typeof record?.errorCode === "string" ? record.errorCode.slice(0, 40) : null,
          );
          return { ok: false, error: "M-Pesa could not be checked. Try again shortly." };
        }
        const resultDesc = typeof record?.ResultDesc === "string" ? record.ResultDesc : "";
        return {
          ok: true,
          pending: false,
          resultCode,
          resultDesc,
          raw: asRecord(json),
        };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : "M-Pesa could not be reached.",
        };
      }
    },
  };
}
