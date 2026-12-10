export type PaymentProviderName = "simulated" | "mpesa_daraja";

export type ProviderPaymentState = "pending" | "succeeded" | "failed" | "cancelled";

/**
 * One attempt, keyed by idempotencyKey. initiate starts the charge (for
 * Daraja STK Push this sends the prompt and returns pending plus the
 * CheckoutRequestID). confirm reads the final status (Daraja callback or
 * status query). Repeating either call with the same key must not create a
 * second charge.
 */
export type InitiatePaymentInput = {
  idempotencyKey: string;
  bookingId: string;
  phone: string;
  amountKes: number;
  reference: string;
  kind: "deposit" | "refund";
};

export type ConfirmPaymentInput = {
  idempotencyKey: string;
  bookingId: string;
  providerReference: string;
  kind: "deposit" | "refund";
};

export type ProviderCallResult =
  | {
      ok: true;
      status: ProviderPaymentState;
      providerReference: string;
      raw: Record<string, unknown>;
    }
  | { ok: false; error: string; raw?: Record<string, unknown> };

export interface PaymentProvider {
  readonly name: PaymentProviderName;
  initiate(input: InitiatePaymentInput): Promise<ProviderCallResult>;
  confirm(input: ConfirmPaymentInput): Promise<ProviderCallResult>;
}

/**
 * Stand-in until the Daraja STK Push provider lands. It never contacts M-Pesa.
 * initiate returns pending and confirm returns succeeded, which is the same
 * two-step shape STK Push uses. The reference always starts with SIM-.
 */
export const simulatedPaymentProvider: PaymentProvider = {
  name: "simulated",
  async initiate(input) {
    if (input.amountKes <= 0) {
      return { ok: false, error: "Deposit amount must be greater than zero." };
    }
    return {
      ok: true,
      status: "pending",
      providerReference: `SIM-${input.reference}-${input.idempotencyKey}`,
      raw: { simulated: true, step: "initiate" },
    };
  },
  async confirm(input) {
    return {
      ok: true,
      status: "succeeded",
      providerReference: input.providerReference,
      raw: { simulated: true, step: "confirm" },
    };
  },
};
