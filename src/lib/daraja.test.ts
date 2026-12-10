import { afterEach, describe, expect, it, vi } from "vitest";
import { createDarajaClient } from "@/lib/daraja/client";
import {
  darajaCallbackSkipped,
  darajaCallbackUrl,
  LOCAL_DEV_STK_CALLBACK_URL,
  paymentPromptMode,
  readDarajaCallbackUrl,
  readPaymentProviderName,
} from "@/lib/daraja/config";
import { parseDarajaCallback, secretEquals } from "@/lib/daraja/payload";
import { nairobiTimestamp, stkPassword } from "@/lib/daraja/password";
import {
  darajaAccountReference,
  toDarajaParty,
} from "@/lib/daraja/phone";
import { getPaymentProvider } from "@/services/payment-provider";
import { createMpesaDarajaProvider } from "@/services/mpesa-daraja.provider";
import type { DarajaClient } from "@/lib/daraja/client";

const SECRET = "consumer-secret-value";
const PASSKEY = "test-passkey";
const NOW = new Date("2026-12-10T09:00:00.000Z");

const SANDBOX_ENV = {
  DARAJA_ENV: "sandbox",
  DARAJA_CONSUMER_KEY: "consumer-key",
  DARAJA_CONSUMER_SECRET: SECRET,
  DARAJA_SHORTCODE: "174379",
  DARAJA_PASSKEY: PASSKEY,
  DARAJA_CALLBACK_BASE_URL: "https://pay.example.com",
  DARAJA_CALLBACK_SECRET: "sandbox-secret-value",
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Daraja password and phone", () => {
  it("builds the Nairobi timestamp and the STK password", () => {
    expect(nairobiTimestamp(NOW)).toBe("20261210120000");
    expect(nairobiTimestamp(new Date("2026-06-15T21:00:00.000Z"))).toBe(
      "20260616000000",
    );
    expect(stkPassword("174379", PASSKEY, "20261210120000")).toBe(
      "MTc0Mzc5dGVzdC1wYXNza2V5MjAyNjEyMTAxMjAwMDA=",
    );
  });

  it("normalises Kenyan mobiles to 2547 or 2541", () => {
    expect(toDarajaParty("0712345678")).toBe("254712345678");
    expect(toDarajaParty("0112345678")).toBe("254112345678");
    expect(toDarajaParty("+254712345678")).toBe("254712345678");
    expect(toDarajaParty("254712345678")).toBe("254712345678");
    expect(toDarajaParty("0712 345 678")).toBe("254712345678");
    expect(toDarajaParty("0812345678")).toBeNull();
    expect(toDarajaParty("+25471234567")).toBeNull();
  });

  it("keeps the account reference alphanumeric and short", () => {
    expect(darajaAccountReference("GRD-101")).toBe("GRD101");
  });

  it("builds an https callback URL that contains the secret", () => {
    expect(
      darajaCallbackUrl("https://pay.example.com/", "sandbox-secret-value"),
    ).toBe(
      "https://pay.example.com/api/payments/daraja/callback/sandbox-secret-value",
    );
    expect(() => darajaCallbackUrl("http://pay.example.com", "sandbox-secret-value")).toThrow(
      /https/,
    );
  });

  it("skips the callback only outside production", () => {
    const credentials = {
      PAYMENT_PROVIDER: "mpesa_daraja",
      DARAJA_ENV: "sandbox",
      DARAJA_CONSUMER_KEY: "consumer-key",
      DARAJA_CONSUMER_SECRET: SECRET,
      DARAJA_SHORTCODE: "174379",
      DARAJA_PASSKEY: PASSKEY,
    };
    expect(LOCAL_DEV_STK_CALLBACK_URL).toBe(
      "https://example.com/api/payments/daraja/callback/local",
    );
    const placeholder = new URL(LOCAL_DEV_STK_CALLBACK_URL);
    expect(placeholder.protocol).toBe("https:");
    expect(placeholder.hostname).toBe("example.com");
    expect(darajaCallbackSkipped({ ...credentials, NODE_ENV: "production" })).toBe(false);
    expect(() =>
      readDarajaCallbackUrl({ ...credentials, NODE_ENV: "production" }),
    ).toThrow(/DARAJA_CALLBACK_BASE_URL/);
    expect(() =>
      readDarajaCallbackUrl({
        ...credentials,
        NODE_ENV: "production",
        DARAJA_CALLBACK_BASE_URL: "http://localhost:3000",
        DARAJA_CALLBACK_SECRET: "sandbox-secret-value",
      }),
    ).toThrow(/https/);
    expect(
      readDarajaCallbackUrl({ ...credentials, NODE_ENV: "development" }),
    ).toBe(LOCAL_DEV_STK_CALLBACK_URL);
    expect(
      readDarajaCallbackUrl({
        ...credentials,
        NODE_ENV: "development",
        DARAJA_CALLBACK_BASE_URL: "http://localhost:3000",
      }),
    ).toBe(LOCAL_DEV_STK_CALLBACK_URL);
    expect(
      readDarajaCallbackUrl({
        ...credentials,
        NODE_ENV: "test",
        DARAJA_CALLBACK_BASE_URL: "http://127.0.0.1:3000/",
      }),
    ).toBe(LOCAL_DEV_STK_CALLBACK_URL);
    expect(() =>
      readDarajaCallbackUrl({
        ...credentials,
        NODE_ENV: "development",
        DARAJA_CALLBACK_BASE_URL: "http://example.com",
        DARAJA_CALLBACK_SECRET: "sandbox-secret-value",
      }),
    ).toThrow(/https/);
    expect(readDarajaCallbackUrl(SANDBOX_ENV)).toBe(
      "https://pay.example.com/api/payments/daraja/callback/sandbox-secret-value",
    );
    expect(paymentPromptMode({ PAYMENT_PROVIDER: "simulated" })).toBe("simulated");
    expect(paymentPromptMode({ PAYMENT_PROVIDER: "mpesa_daraja", DARAJA_ENV: "sandbox" })).toBe(
      "sandbox",
    );
    expect(
      paymentPromptMode({ PAYMENT_PROVIDER: "mpesa_daraja", DARAJA_ENV: "production" }),
    ).toBe("live");
  });
});

describe("Daraja client", () => {
  it("caches the OAuth token and sends the STK Push body", async () => {
    let nowMs = NOW.getTime();
    const bodies: Record<string, unknown>[] = [];
    const http = vi.fn(async (url: string, init: RequestInit) => {
      if (String(url).includes("/oauth/")) {
        return jsonResponse(200, { access_token: "token-a", expires_in: "3600" });
      }
      bodies.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      expect(init.signal).toBeInstanceOf(AbortSignal);
      return jsonResponse(200, {
        MerchantRequestID: "merch-1",
        CheckoutRequestID: "ws_CO_10122026120000",
        ResponseCode: "0",
        ResponseDescription: "Success. Request accepted for processing",
        CustomerMessage: "Success. Request accepted for processing",
      });
    });

    const client = createDarajaClient({
      http,
      env: SANDBOX_ENV,
      now: () => new Date(nowMs),
    });
    const first = await client.stkPush({
      amountKes: 12600,
      phone: "0712345678",
      accountReference: "GRD-101",
    });
    const second = await client.stkPush({
      amountKes: 12600,
      phone: "0712345678",
      accountReference: "GRD-101",
    });

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(bodies[0]).toMatchObject({
      BusinessShortCode: "174379",
      Password: "MTc0Mzc5dGVzdC1wYXNza2V5MjAyNjEyMTAxMjAwMDA=",
      Timestamp: "20261210120000",
      TransactionType: "CustomerPayBillOnline",
      Amount: 12600,
      PartyA: "254712345678",
      PartyB: "174379",
      PhoneNumber: "254712345678",
      CallBackURL:
        "https://pay.example.com/api/payments/daraja/callback/sandbox-secret-value",
      AccountReference: "GRD101",
      TransactionDesc: "Deposit",
    });
    expect(JSON.stringify(bodies[0])).not.toContain(SECRET);
    expect(JSON.stringify(bodies[0])).not.toContain(PASSKEY);
    const oauthCalls = http.mock.calls.filter((call) =>
      String(call[0]).includes("/oauth/"),
    );
    expect(oauthCalls).toHaveLength(1);

    nowMs += 3_600_000;
    await client.stkPush({
      amountKes: 12600,
      phone: "0712345678",
      accountReference: "GRD-101",
    });
    expect(
      http.mock.calls.filter((call) => String(call[0]).includes("/oauth/")),
    ).toHaveLength(2);
  });

  it("does not log the token or the consumer secret when OAuth fails", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const http = vi.fn(async () =>
      jsonResponse(401, { errorCode: "401.1", errorMessage: SECRET }),
    );
    const client = createDarajaClient({ http, env: SANDBOX_ENV, now: () => NOW });
    const result = await client.stkPush({
      amountKes: 1,
      phone: "254712345678",
      accountReference: "GRD101",
    });

    expect(result.ok).toBe(false);
    expect(info.mock.calls.flat().join(" ")).not.toContain(SECRET);
    expect(info.mock.calls.flat().join(" ")).not.toContain(PASSKEY);
  });

  it("treats a still-processing query as pending", async () => {
    const http = vi.fn(async (url: string) => {
      if (String(url).includes("/oauth/")) {
        return jsonResponse(200, { access_token: "token-a", expires_in: 3600 });
      }
      return jsonResponse(500, {
        errorCode: "500.001.1001",
        errorMessage: "The transaction is being processed",
      });
    });
    const client = createDarajaClient({ http, env: SANDBOX_ENV, now: () => NOW });
    const result = await client.stkQuery("ws_CO_10122026120000");
    expect(result).toMatchObject({ ok: true, pending: true });
  });
});

describe("provider selection", () => {
  it("defaults to simulated and uses Daraja when asked", () => {
    vi.stubEnv("PAYMENT_PROVIDER", "");
    expect(readPaymentProviderName()).toBe("simulated");
    expect(getPaymentProvider().name).toBe("simulated");
    vi.stubEnv("PAYMENT_PROVIDER", " mpesa_daraja ");
    expect(getPaymentProvider().name).toBe("mpesa_daraja");
    expect(() => readPaymentProviderName({ PAYMENT_PROVIDER: "cash" })).toThrow(
      /simulated or mpesa_daraja/,
    );
  });

  it("does not send a second STK Push for the same idempotency key", async () => {
    const gateway: DarajaClient = {
      stkPush: vi.fn(async () => ({
        ok: true as const,
        checkoutRequestId: "ws_CO_10122026120000",
        merchantRequestId: null,
        customerMessage: null,
        raw: {},
      })),
      stkQuery: vi.fn(async () => ({
        ok: true as const,
        pending: false as const,
        resultCode: 1032,
        resultDesc: "cancelled",
        raw: {},
      })),
    };
    const provider = createMpesaDarajaProvider(gateway);
    const input = {
      idempotencyKey: "deposit:booking:1",
      bookingId: "11111111-1111-4111-8111-111111111111",
      phone: "0712345678",
      amountKes: 100,
      reference: "GRD-101",
      kind: "deposit" as const,
    };
    const first = await provider.initiate(input);
    const second = await provider.initiate(input);
    expect(first).toEqual(second);
    expect(gateway.stkPush).toHaveBeenCalledTimes(1);
    expect(gateway.stkPush).toHaveBeenCalledWith(
      expect.objectContaining({ phone: "0712345678", amountKes: 100 }),
    );

    const confirmed = await provider.confirm({
      idempotencyKey: input.idempotencyKey,
      bookingId: input.bookingId,
      providerReference: "ws_CO_10122026120000",
      kind: "deposit",
    });
    expect(confirmed).toMatchObject({ ok: true, status: "cancelled" });
  });
});

describe("callback payload", () => {
  it("reads the receipt and amount and redacts the phone", () => {
    const event = parseDarajaCallback({
      Body: {
        stkCallback: {
          CheckoutRequestID: "ws_CO_10122026120000",
          ResultCode: 0,
          ResultDesc: "The service request is processed successfully.",
          CallbackMetadata: {
            Item: [
              { Name: "Amount", Value: 12600 },
              { Name: "MpesaReceiptNumber", Value: "NLJ7RT61SV" },
              { Name: "PhoneNumber", Value: 254712345678 },
            ],
          },
        },
      },
    });

    expect(event?.amountKes).toBe(12600);
    expect(event?.receipt).toBe("NLJ7RT61SV");
    expect(JSON.stringify(event?.payload)).not.toContain("254712345678");
    expect(secretEquals("sandbox-secret-value", "sandbox-secret-value")).toBe(true);
    expect(secretEquals("sandbox-secret-value", "other-secret-value!")).toBe(false);
  });
});
