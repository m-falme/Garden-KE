import { createDarajaClient, type DarajaClient } from "@/lib/daraja/client";
import { readPaymentProviderName } from "@/lib/daraja/config";
import { createMpesaDarajaProvider } from "@/services/mpesa-daraja.provider";
import {
  simulatedPaymentProvider,
  type PaymentProvider,
} from "@/services/payment.service";

let sharedClient: DarajaClient | null = null;

function sharedGateway(): DarajaClient {
  sharedClient ??= createDarajaClient();
  return sharedClient;
}

export const mpesaDarajaProvider: PaymentProvider = createMpesaDarajaProvider({
  stkPush: (input) => sharedGateway().stkPush(input),
  stkQuery: (checkoutRequestId) => sharedGateway().stkQuery(checkoutRequestId),
});

export function getPaymentProvider(): PaymentProvider {
  return readPaymentProviderName() === "mpesa_daraja"
    ? mpesaDarajaProvider
    : simulatedPaymentProvider;
}
