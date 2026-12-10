import type { BookingStatus } from "@/lib/booking-status";
import type { DarajaEvent } from "@/lib/daraja/payload";

export const AMOUNT_MISMATCH_REASON =
  "M-Pesa took a different amount from the deposit due. The date was not confirmed. A refund is owed and is not sent automatically.";

export const HOLD_EXPIRED_REASON =
  "The 24-hour quote hold ended before this payment could confirm the date. A refund is owed and is not sent automatically.";

export const DATE_UNAVAILABLE_REASON =
  "The date was no longer available when the payment arrived. The booking was not confirmed. A refund is owed and is not sent automatically.";

export const NOT_WAITING_REASON =
  "The booking was no longer waiting for a deposit when the payment arrived. A refund is owed and is not sent automatically.";

const FAILURES: Record<number, { status: "failed" | "cancelled"; reason: string }> = {
  1: {
    status: "failed",
    reason: "M-Pesa declined the payment because the balance was too low.",
  },
  1032: {
    status: "cancelled",
    reason: "The M-Pesa request was cancelled.",
  },
  1037: {
    status: "failed",
    reason: "The M-Pesa prompt timed out before a PIN was entered.",
  },
  2001: {
    status: "failed",
    reason: "M-Pesa rejected the PIN.",
  },
  1019: {
    status: "failed",
    reason: "The M-Pesa request expired.",
  },
  1001: {
    status: "failed",
    reason: "M-Pesa could not reach this phone.",
  },
};

export function failureForCode(resultCode: number): {
  status: "failed" | "cancelled";
  reason: string;
} {
  return (
    FAILURES[resultCode] ?? {
      status: "failed",
      reason: "M-Pesa did not complete the payment.",
    }
  );
}

export type PaymentPhase = "pending" | "succeeded" | "failed" | "cancelled";

export type BookingGate = {
  status: BookingStatus;
  holdLapsed: boolean;
  dateAvailable: boolean;
};

export type DecideInput = {
  paymentStatus: PaymentPhase;
  expectedAmountKes: number;
  existingReceipt: string | null;
  refundRequired: boolean;
  refundReason: string | null;
  booking: BookingGate | null;
  event: DarajaEvent;
};

export type Decision =
  | { type: "noop" }
  | { type: "pending" }
  | { type: "enrich_receipt"; receipt: string }
  | { type: "fail"; status: "failed" | "cancelled"; reason: string }
  | { type: "confirm" }
  | { type: "refund"; reason: string }
  | { type: "finish_refund"; reason: string };

export function settlementRaw(
  event: DarajaEvent,
  extra: {
    failureReason?: string | null;
    refundRequired?: boolean;
    refundReason?: string | null;
  } = {},
): Record<string, unknown> {
  return {
    source: event.source,
    resultCode: event.resultCode,
    resultDesc: event.resultDesc,
    receipt: event.receipt,
    amountKes: event.amountKes,
    failureReason: extra.failureReason ?? null,
    refundRequired: extra.refundRequired ?? false,
    refundReason: extra.refundReason ?? null,
    checkoutRequestId: event.checkoutRequestId,
    merchantRequestId: event.merchantRequestId,
    payload: event.payload,
  };
}

function refundAmount(event: DarajaEvent, expectedAmountKes: number): number {
  if (event.amountKes !== null && event.amountKes > 0) return event.amountKes;
  return expectedAmountKes;
}

function canEnrich(input: DecideInput): string | null {
  if (!input.event.receipt || input.existingReceipt) return null;
  if (
    input.event.amountKes !== null &&
    input.event.amountKes !== input.expectedAmountKes
  ) {
    return null;
  }
  return input.event.receipt;
}

export function decideDarajaSettlement(input: DecideInput): Decision {
  if (input.event.resultCode === 4999) return { type: "pending" };

  if (input.paymentStatus === "succeeded") {
    if (input.refundRequired) {
      if (input.booking?.status === "quoting") {
        return {
          type: "finish_refund",
          reason: input.refundReason ?? NOT_WAITING_REASON,
        };
      }
      const receipt = canEnrich(input);
      if (receipt) return { type: "enrich_receipt", receipt };
      return { type: "noop" };
    }

    const amountMismatch =
      input.event.amountKes !== null &&
      input.event.amountKes !== input.expectedAmountKes;
    const settled =
      input.booking?.status === "deposit_paid" ||
      input.booking?.status === "confirmed";
    if (amountMismatch && !settled) {
      return { type: "refund", reason: AMOUNT_MISMATCH_REASON };
    }
    if (input.booking?.status === "quoting") {
      if (input.booking.holdLapsed) {
        return { type: "refund", reason: HOLD_EXPIRED_REASON };
      }
      if (!input.booking.dateAvailable) {
        return { type: "refund", reason: DATE_UNAVAILABLE_REASON };
      }
      return { type: "confirm" };
    }
    if (input.booking && !settled) {
      return { type: "refund", reason: NOT_WAITING_REASON };
    }
    const receipt = !amountMismatch ? canEnrich(input) : null;
    if (receipt) return { type: "enrich_receipt", receipt };
    return { type: "noop" };
  }

  if (input.paymentStatus !== "pending") return { type: "noop" };

  if (input.event.resultCode !== 0) {
    const failure = failureForCode(input.event.resultCode);
    return { type: "fail", status: failure.status, reason: failure.reason };
  }

  if (
    input.event.amountKes !== null &&
    input.event.amountKes !== input.expectedAmountKes
  ) {
    return { type: "refund", reason: AMOUNT_MISMATCH_REASON };
  }

  if (!input.booking || input.booking.status !== "quoting") {
    return { type: "refund", reason: NOT_WAITING_REASON };
  }
  if (input.booking.holdLapsed) {
    return { type: "refund", reason: HOLD_EXPIRED_REASON };
  }
  if (!input.booking.dateAvailable) {
    return { type: "refund", reason: DATE_UNAVAILABLE_REASON };
  }
  return { type: "confirm" };
}

export type ConfirmResult = "ok" | "hold_expired" | "date_taken" | "rejected";

export type SettlementWriter = {
  updateIfPending(patch: {
    status: "succeeded" | "failed" | "cancelled";
    raw: Record<string, unknown>;
  }): Promise<boolean>;
  enrichReceipt(receipt: string, raw: Record<string, unknown>): Promise<void>;
  ensureRefund(amountKes: number): Promise<void>;
  releaseQuote(): Promise<void>;
  confirmDeposit(reference: string): Promise<ConfirmResult>;
  markRefundRequired(reason: string, raw: Record<string, unknown>): Promise<void>;
};

async function refundTaken(
  input: DecideInput,
  writer: SettlementWriter,
  reason: string,
  alreadySucceeded: boolean,
): Promise<Decision> {
  const raw = settlementRaw(input.event, {
    refundRequired: true,
    refundReason: reason,
  });
  if (!alreadySucceeded) {
    const updated = await writer.updateIfPending({ status: "succeeded", raw });
    if (!updated) return { type: "noop" };
  } else {
    await writer.markRefundRequired(reason, raw);
  }
  await writer.ensureRefund(refundAmount(input.event, input.expectedAmountKes));
  await writer.releaseQuote();
  return { type: "refund", reason };
}

export async function applyDarajaOutcome(
  input: DecideInput,
  writer: SettlementWriter,
): Promise<Decision> {
  const decision = decideDarajaSettlement(input);

  if (decision.type === "noop" || decision.type === "pending") return decision;

  if (decision.type === "enrich_receipt") {
    await writer.enrichReceipt(
      decision.receipt,
      settlementRaw(input.event, {
        refundRequired: input.refundRequired,
        refundReason: input.refundReason,
      }),
    );
    return decision;
  }

  if (decision.type === "fail") {
    const updated = await writer.updateIfPending({
      status: decision.status,
      raw: settlementRaw(input.event, { failureReason: decision.reason }),
    });
    return updated ? decision : { type: "noop" };
  }

  if (decision.type === "finish_refund") {
    await writer.ensureRefund(refundAmount(input.event, input.expectedAmountKes));
    await writer.releaseQuote();
    return decision;
  }

  if (decision.type === "refund") {
    return refundTaken(
      input,
      writer,
      decision.reason,
      input.paymentStatus === "succeeded",
    );
  }

  if (input.paymentStatus === "pending") {
    const updated = await writer.updateIfPending({
      status: "succeeded",
      raw: settlementRaw(input.event, {}),
    });
    if (!updated) return { type: "noop" };
  }

  const confirmed = await writer.confirmDeposit(
    input.event.receipt ?? input.event.checkoutRequestId,
  );
  if (confirmed === "ok") return { type: "confirm" };
  if (confirmed === "rejected") {
    throw new Error("Deposit was paid but the booking could not be updated.");
  }
  const reason =
    confirmed === "hold_expired" ? HOLD_EXPIRED_REASON : DATE_UNAVAILABLE_REASON;
  await writer.markRefundRequired(
    reason,
    settlementRaw(input.event, { refundRequired: true, refundReason: reason }),
  );
  await writer.ensureRefund(refundAmount(input.event, input.expectedAmountKes));
  await writer.releaseQuote();
  return { type: "refund", reason };
}
