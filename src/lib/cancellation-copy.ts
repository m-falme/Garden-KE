import {
  DEPOSIT_REFUND_LEAD_DAYS,
  refundForCancellation,
} from "@/lib/booking-policy";
import type { BookingStatus } from "@/lib/booking-status";
import { DEPOSIT_PERCENT } from "@/lib/deposit";
import { formatKes } from "@/lib/pricing";

const CONFIRM_INTRO =
  "Cancel this booking? We will record the cancellation. No WhatsApp or SMS is sent.";

export function refundRuleSummary(): string {
  return `Cancel ${DEPOSIT_REFUND_LEAD_DAYS} or more days before the event and the deposit is refunded in full. Cancel later and the deposit is forfeited.`;
}

export function depositShareLabel(): string {
  return `Deposit, ${DEPOSIT_PERCENT}%`;
}

export function balanceShareLabel(): string {
  return `On the day, ${100 - DEPOSIT_PERCENT}%`;
}

export function cancellationConfirmCopy(input: {
  fromStatus: BookingStatus;
  eventDate: string;
  cancelledAt: Date;
  succeededDepositKes: number | null;
}): string {
  const paid = input.succeededDepositKes ?? 0;
  const holdsDeposit =
    paid > 0 &&
    (input.fromStatus === "deposit_paid" || input.fromStatus === "confirmed");
  if (!holdsDeposit) {
    return `${CONFIRM_INTRO} No deposit is refunded, because none is held on this booking.`;
  }
  const refund = refundForCancellation({
    fromStatus: input.fromStatus,
    eventDate: input.eventDate,
    cancelledAt: input.cancelledAt,
    succeededDepositKes: paid,
  });
  if (refund.owed) {
    return `${CONFIRM_INTRO} The deposit of ${formatKes(refund.amountKes)} is refunded in full. Recording the refund does not send the money.`;
  }
  return `${CONFIRM_INTRO} The deposit of ${formatKes(paid)} is forfeited, because this is fewer than ${DEPOSIT_REFUND_LEAD_DAYS} days before the event.`;
}

/** Describes the cancellation already stored on the booking. */
export function recordedCancellationCopy(input: {
  depositKes: number | null;
  refundRecorded: boolean;
}): string {
  const paid = input.depositKes ?? 0;
  if (paid <= 0) {
    return "No deposit was paid on this booking, so nothing is refunded or forfeited.";
  }
  if (input.refundRecorded) {
    return `The deposit of ${formatKes(paid)} is refunded in full. The refund is recorded and is not sent automatically.`;
  }
  return `The deposit of ${formatKes(paid)} is forfeited. A refund was not recorded, which is what happens when a cancellation is fewer than ${DEPOSIT_REFUND_LEAD_DAYS} days before the event.`;
}
