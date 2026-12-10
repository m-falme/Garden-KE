import { DARAJA_MAX_AMOUNT_KES } from "@/lib/daraja/config";
import type { DarajaClient } from "@/lib/daraja/client";
import { isCheckoutRequestId, toDarajaParty } from "@/lib/daraja/phone";
import { failureForCode } from "@/services/daraja-settlement";
import type {
  PaymentProvider,
  ProviderCallResult,
} from "@/services/payment.service";

const CACHE_LIMIT = 500;

export function createMpesaDarajaProvider(gateway: DarajaClient): PaymentProvider {
  const cache = new Map<string, ProviderCallResult>();

  function remember(key: string, result: ProviderCallResult): void {
    if (!result.ok) return;
    if (cache.size >= CACHE_LIMIT) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
    cache.set(key, result);
  }

  return {
    name: "mpesa_daraja",
    async initiate(input) {
      const cached = cache.get(input.idempotencyKey);
      if (cached?.ok) return cached;

      if (!Number.isInteger(input.amountKes) || input.amountKes < 1) {
        return { ok: false, error: "Deposit amount must be a whole number of shillings." };
      }
      if (input.amountKes > DARAJA_MAX_AMOUNT_KES) {
        return {
          ok: false,
          error: `M-Pesa prompts are limited to KES ${DARAJA_MAX_AMOUNT_KES.toLocaleString("en-KE")}. The team will arrange this deposit.`,
        };
      }
      if (!toDarajaParty(input.phone)) {
        return { ok: false, error: "Enter a Safaricom number, like 0712 345 678." };
      }

      const pushed = await gateway.stkPush({
        amountKes: input.amountKes,
        phone: input.phone,
        accountReference: input.reference,
      });
      if (!pushed.ok) {
        return { ok: false, error: pushed.error, raw: pushed.raw };
      }
      const result: ProviderCallResult = {
        ok: true,
        status: "pending",
        providerReference: pushed.checkoutRequestId,
        raw: {
          ...pushed.raw,
          merchantRequestId: pushed.merchantRequestId,
          checkoutRequestId: pushed.checkoutRequestId,
        },
      };
      remember(input.idempotencyKey, result);
      return result;
    },
    async confirm(input) {
      if (!isCheckoutRequestId(input.providerReference)) {
        return { ok: false, error: "This payment has no M-Pesa request to check." };
      }
      const queried = await gateway.stkQuery(input.providerReference);
      if (!queried.ok || queried.pending) {
        return {
          ok: true,
          status: "pending",
          providerReference: input.providerReference,
          raw: queried.ok ? queried.raw : { failureReason: queried.error },
        };
      }
      if (queried.resultCode === 0) {
        return {
          ok: true,
          status: "succeeded",
          providerReference: input.providerReference,
          raw: queried.raw,
        };
      }
      const failure = failureForCode(queried.resultCode);
      return {
        ok: true,
        status: failure.status,
        providerReference: input.providerReference,
        raw: {
          ...queried.raw,
          resultCode: queried.resultCode,
          failureReason: failure.reason,
        },
      };
    },
  };
}
