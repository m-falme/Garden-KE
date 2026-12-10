import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const PHONE_ITEM = /phone|pin|password|secret|token|passkey/i;

export function secretEquals(provided: string, expected: string): boolean {
  const left = createHash("sha256").update(provided).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

export function redactDarajaPayload(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactDarajaPayload);
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  if (record.Name === "PhoneNumber") {
    return { ...record, Value: "redacted" };
  }
  const redacted: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(record)) {
    redacted[key] = PHONE_ITEM.test(key) ? "redacted" : redactDarajaPayload(item);
  }
  return redacted;
}

export function coerceResultCode(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (typeof value === "string" && /^-?\d+$/.test(value)) {
    const code = Number(value);
    return Number.isSafeInteger(code) ? code : null;
  }
  return null;
}

export function readCallbackMetadata(
  items: readonly { Name?: string; Value?: string | number }[] | undefined,
): { amountKes: number | null; receipt: string | null } {
  let amountKes: number | null = null;
  let receipt: string | null = null;
  for (const item of items ?? []) {
    if (item.Name === "Amount" && item.Value !== undefined) {
      const parsed =
        typeof item.Value === "number" ? item.Value : Number(item.Value);
      if (Number.isInteger(parsed) && parsed > 0) amountKes = parsed;
    }
    if (item.Name === "MpesaReceiptNumber" && item.Value !== undefined) {
      const text = String(item.Value).trim();
      if (/^[A-Za-z0-9]{4,20}$/.test(text)) receipt = text;
    }
  }
  return { amountKes, receipt };
}

const metadataItemSchema = z.object({
  Name: z.string(),
  Value: z.union([z.string(), z.number()]).optional(),
});

const callbackSchema = z.object({
  Body: z.object({
    stkCallback: z.object({
      MerchantRequestID: z.string().max(80).optional(),
      CheckoutRequestID: z.string().min(10).max(80),
      ResultCode: z.union([z.number(), z.string()]),
      ResultDesc: z.string().max(300).optional(),
      CallbackMetadata: z
        .object({
          Item: z.array(metadataItemSchema).optional(),
        })
        .optional(),
    }),
  }),
});

export type DarajaEvent = {
  checkoutRequestId: string;
  resultCode: number;
  resultDesc: string;
  amountKes: number | null;
  receipt: string | null;
  merchantRequestId: string | null;
  payload: unknown;
  source: "callback" | "query";
};

export function parseDarajaCallback(payload: unknown): DarajaEvent | null {
  const parsed = callbackSchema.safeParse(payload);
  if (!parsed.success) return null;
  const callback = parsed.data.Body.stkCallback;
  if (!/^[A-Za-z0-9_-]{10,80}$/.test(callback.CheckoutRequestID)) return null;
  const resultCode = coerceResultCode(callback.ResultCode);
  if (resultCode === null) return null;
  const metadata = readCallbackMetadata(callback.CallbackMetadata?.Item);
  return {
    checkoutRequestId: callback.CheckoutRequestID,
    resultCode,
    resultDesc: callback.ResultDesc ?? "",
    amountKes: metadata.amountKes,
    receipt: metadata.receipt,
    merchantRequestId: callback.MerchantRequestID ?? null,
    payload: redactDarajaPayload(payload),
    source: "callback",
  };
}

export function isStillProcessingMessage(value: unknown): boolean {
  if (typeof value !== "string") return false;
  return /being processed|still under processing|in progress/i.test(value);
}

const PROCESSING_CODES = new Set([4999]);

export function isProcessingResultCode(code: number): boolean {
  return PROCESSING_CODES.has(code);
}
