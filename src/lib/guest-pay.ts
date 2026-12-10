import { quoteHoldHasLapsed } from "@/lib/booking-policy";
import { CLIENT_STATUS_COPY } from "@/lib/client-status";
import { balanceDueOnTheDayKes } from "@/lib/deposit";
import type { BookingStatus } from "@/lib/booking-status";
import {
  MPESA_DECLINED_REASON,
  MPESA_TIMED_OUT_REASON,
  paidDepositMessage,
  quotingStatusMessage,
  type PaymentPromptMode,
} from "@/lib/payment-copy";
import { failureForCode } from "@/services/daraja-settlement";
import type { Json } from "@/types/database";

export type LedgerFacts = {
  receipt: string | null;
  failureReason: string | null;
  refundRequired: boolean;
  refundReason: string | null;
};

export function readLedgerFacts(raw: Json | null | undefined): LedgerFacts {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      receipt: null,
      failureReason: null,
      refundRequired: false,
      refundReason: null,
    };
  }
  const record = raw as Record<string, Json | undefined>;
  const receipt = typeof record.receipt === "string" ? record.receipt : null;
  const failureReason =
    typeof record.failureReason === "string" ? record.failureReason : null;
  const refundReason =
    typeof record.refundReason === "string" ? record.refundReason : null;
  return {
    receipt: receipt && receipt.trim() !== "" ? receipt : null,
    failureReason: failureReason && failureReason.trim() !== "" ? failureReason : null,
    refundRequired: record.refundRequired === true,
    refundReason: refundReason && refundReason.trim() !== "" ? refundReason : null,
  };
}

export function paymentProviderLabel(provider: string): string {
  return provider === "mpesa_daraja" ? "M-Pesa" : "Simulated";
}

export function readResultCode(raw: Json | null | undefined): number | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const code = (raw as Record<string, Json | undefined>).resultCode;
  return typeof code === "number" && Number.isInteger(code) ? code : null;
}

const LEGACY_DECLINED = new Set([
  "M-Pesa declined the payment because the balance was too low.",
  "M-Pesa rejected the PIN.",
  "The M-Pesa request expired.",
  "M-Pesa could not reach this phone.",
  "M-Pesa did not complete the payment.",
]);

const ACCOUNT_DETAIL = /balance too low|insufficient balance|insufficient funds|rejected the pin|wrong pin/i;

/** Customer copy for a failed prompt. Prefers the result code over any stored sentence. */
export function customerFailureReason(raw: Json | null | undefined): string | null {
  const code = readResultCode(raw);
  if (code !== null && code !== 0) return failureForCode(code).reason;
  const stored = readLedgerFacts(raw).failureReason;
  if (!stored) return null;
  if (stored === "The M-Pesa prompt timed out before a PIN was entered.") {
    return MPESA_TIMED_OUT_REASON;
  }
  if (LEGACY_DECLINED.has(stored) || ACCOUNT_DETAIL.test(stored)) return MPESA_DECLINED_REASON;
  return stored;
}

export type GuestPayPhase =
  | "ready"
  | "awaiting_pin"
  | "failed"
  | "expired"
  | "refund_owed"
  | "confirming";

export type GuestPayPanelModel =
  | { show: false }
  | {
      show: true;
      phase: GuestPayPhase;
      depositKes: number;
      balanceKes: number;
      holdExpiresAt: string | null;
      phone: string;
      failureReason: string | null;
      refundReason: string | null;
    };

type PanelPayment = {
  kind: string;
  status: string;
  provider: string;
  provider_reference: string | null;
  raw_response: Json | null;
  created_at: string;
  amount_kes?: number;
};

function panelBase(input: {
  depositKes: number;
  totalKes: number;
  holdExpiresAt: string | null;
  phone: string;
  phase: GuestPayPhase;
  failureReason?: string | null;
  refundReason?: string | null;
}): GuestPayPanelModel {
  return {
    show: true,
    phase: input.phase,
    depositKes: input.depositKes,
    balanceKes: balanceDueOnTheDayKes(input.totalKes, input.depositKes),
    holdExpiresAt: input.holdExpiresAt,
    phone: input.phone,
    failureReason: input.failureReason ?? null,
    refundReason: input.refundReason ?? null,
  };
}

export function guestCanStartPayment(input: {
  status: BookingStatus;
  holdExpiresAt: string | null;
  depositKes: number | null;
  now?: Date;
}): { ok: true; amountKes: number } | { ok: false; error: string } {
  if (input.status !== "quoting") {
    return { ok: false, error: "This booking is not waiting for a deposit." };
  }
  if (quoteHoldHasLapsed(input.holdExpiresAt, input.now)) {
    return { ok: false, error: "The 24-hour quote hold has expired." };
  }
  if (input.depositKes === null || input.depositKes <= 0) {
    return { ok: false, error: "This quote does not have a deposit amount yet." };
  }
  return { ok: true, amountKes: input.depositKes };
}

export function guestPayPanel(input: {
  mpesaEnabled: boolean;
  status: BookingStatus;
  holdExpiresAt: string | null;
  depositKes: number | null;
  totalKes: number;
  phone: string;
  payments: readonly PanelPayment[];
  now?: Date;
}): GuestPayPanelModel {
  if (!input.mpesaEnabled) return { show: false };

  const deposits = input.payments
    .filter((payment) => payment.kind === "deposit")
    .slice()
    .sort((left, right) => left.created_at.localeCompare(right.created_at));
  const succeeded = deposits.find((payment) => payment.status === "succeeded");
  const succeededFacts = succeeded ? readLedgerFacts(succeeded.raw_response) : null;
  const depositKes = input.depositKes ?? succeeded?.amount_kes ?? null;

  if (succeededFacts?.refundRequired && depositKes !== null) {
    return panelBase({
      depositKes,
      totalKes: input.totalKes,
      holdExpiresAt: input.holdExpiresAt,
      phone: input.phone,
      phase: "refund_owed",
      refundReason: succeededFacts.refundReason,
    });
  }

  if (
    succeeded &&
    (input.status === "deposit_paid" || input.status === "confirmed")
  ) {
    return { show: false };
  }

  if (succeeded && input.status === "quoting" && depositKes !== null) {
    return panelBase({
      depositKes,
      totalKes: input.totalKes,
      holdExpiresAt: input.holdExpiresAt,
      phone: input.phone,
      phase: "confirming",
    });
  }

  const holdLapsed =
    input.status === "expired" || quoteHoldHasLapsed(input.holdExpiresAt, input.now);
  const pending = deposits.find((payment) => payment.status === "pending");
  if (holdLapsed) {
    if (pending && depositKes !== null) {
      return panelBase({
        depositKes,
        totalKes: input.totalKes,
        holdExpiresAt: input.holdExpiresAt,
        phone: input.phone,
        phase: "expired",
      });
    }
    return { show: false };
  }

  if (input.status !== "quoting" || depositKes === null) return { show: false };

  if (pending) {
    return panelBase({
      depositKes,
      totalKes: input.totalKes,
      holdExpiresAt: input.holdExpiresAt,
      phone: input.phone,
      phase: "awaiting_pin",
    });
  }

  const latest = deposits.at(-1);
  if (latest && (latest.status === "failed" || latest.status === "cancelled")) {
    return panelBase({
      depositKes,
      totalKes: input.totalKes,
      holdExpiresAt: input.holdExpiresAt,
      phone: input.phone,
      phase: "failed",
      failureReason: customerFailureReason(latest.raw_response),
    });
  }

  return panelBase({
    depositKes,
    totalKes: input.totalKes,
    holdExpiresAt: input.holdExpiresAt,
    phone: input.phone,
    phase: "ready",
  });
}

export function guestStatusCopy(
  status: BookingStatus,
  payment: {
    mpesaEnabled: boolean;
    mpesaDeposit: boolean;
    refundRequired: boolean;
    refundReason: string | null;
    promptMode?: PaymentPromptMode;
  },
): { title: string; message: string } {
  const mode: PaymentPromptMode = payment.promptMode ?? (payment.mpesaEnabled ? "live" : "simulated");
  if (payment.refundRequired) {
    return {
      title: "Payment received, date not confirmed",
      message:
        payment.refundReason ??
        "We received your M-Pesa payment but could not confirm the date. A refund is owed and is not sent automatically.",
    };
  }
  if (status === "deposit_paid" && payment.mpesaDeposit) {
    return {
      title: "Deposit received",
      message: paidDepositMessage(mode),
    };
  }
  if (status === "quoting" && payment.mpesaEnabled) {
    return {
      title: CLIENT_STATUS_COPY.quoting.title,
      message: quotingStatusMessage(mode),
    };
  }
  return CLIENT_STATUS_COPY[status];
}

export function depositStepLabel(mpesaEnabled: boolean): string {
  return mpesaEnabled ? "Deposit paid" : "Test deposit";
}
