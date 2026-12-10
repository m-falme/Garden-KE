export type PaymentPromptMode = "simulated" | "sandbox" | "live";

const SIMULATED_DEPOSIT =
  "Until live M-Pesa is switched on, that prompt is a simulated test payment and does not charge your phone.";

const SANDBOX_DEPOSIT =
  "Safaricom sends a test prompt to the phone number you enter. No real money moves.";

export function howItWorksDeposit(mode: PaymentPromptMode): string {
  if (mode === "sandbox") {
    return `The deposit is paid in the app. ${SANDBOX_DEPOSIT}`;
  }
  if (mode === "live") {
    return "The deposit is paid in the app with an M-Pesa prompt.";
  }
  return `The deposit is paid in the app with an M-Pesa prompt. ${SIMULATED_DEPOSIT}`;
}

export function depositFaqAnswer(mode: PaymentPromptMode): string {
  const middle =
    mode === "sandbox"
      ? SANDBOX_DEPOSIT
      : mode === "live"
        ? "You pay it in the app with an M-Pesa prompt."
        : `You pay it in the app with an M-Pesa prompt. ${SIMULATED_DEPOSIT}`;
  return `The deposit is 30% of the total, rounded up to the nearest KES 100. It holds the date for 24 hours. ${middle} The other 70% is due on the day and is not collected in the app.`;
}

export function requestSentDepositStep(mode: PaymentPromptMode): string {
  if (mode === "sandbox") {
    return `You pay a 30% deposit in the app to keep the hold. ${SANDBOX_DEPOSIT} The other 70% is due on the day, outside the app.`;
  }
  if (mode === "live") {
    return "You pay a 30% deposit in the app to keep the hold, with an M-Pesa prompt. The other 70% is due on the day, outside the app.";
  }
  return `You pay a 30% deposit in the app to keep the hold. ${SIMULATED_DEPOSIT} The other 70% is due on the day, outside the app.`;
}

export const SANDBOX_PROMPT_NOTE =
  "Safaricom sends a test prompt to this phone. No real money moves.";

/** Shown when M-Pesa declines a prompt. The booking page adds the hold retry line. */
export const MPESA_DECLINED_REASON = "Your M-Pesa payment didn't go through.";

export const MPESA_CANCELLED_REASON = "The M-Pesa request was cancelled.";

export const MPESA_TIMED_OUT_REASON = "The M-Pesa prompt timed out.";

export function quotingStatusMessage(mode: PaymentPromptMode): string {
  if (mode === "sandbox") {
    return "Your date is held for 24 hours. Pay the deposit below. Safaricom sends a test prompt. No real money moves. The rest is due on the day and is not collected in the app.";
  }
  return "Your date is held for 24 hours. Pay the deposit below with M-Pesa to keep it. The rest is due on the day and is not collected in the app.";
}

export function paidDepositMessage(mode: PaymentPromptMode): string {
  if (mode === "sandbox") {
    return "Safaricom's test result is recorded. No real money moves. The rest is due on the day and is not collected in the app. We'll contact you to confirm the booking.";
  }
  return "Your M-Pesa deposit is recorded. The rest is due on the day and is not collected in the app. We'll contact you to confirm the booking.";
}

export function adminQuoteNote(mode: PaymentPromptMode): string {
  if (mode === "simulated") {
    return "Recording the deposit is a simulated test payment. M-Pesa is not called. The quote holds the date for 24 hours.";
  }
  if (mode === "sandbox") {
    return "The guest pays the deposit from their booking page. Safaricom sends a test prompt. No real money moves. The quote holds the date for 24 hours.";
  }
  return "The guest pays the deposit from their booking page. M-Pesa sends a prompt to their phone. The quote holds the date for 24 hours.";
}

export function adminLedgerNote(mode: PaymentPromptMode): string {
  if (mode === "simulated") {
    return "The balance is paid on the day, outside the app. Deposits recorded here are simulated test payments. M-Pesa is not called.";
  }
  const sandbox =
    mode === "sandbox"
      ? " Safaricom sends a test prompt. No real money moves."
      : "";
  return `The guest pays the 30% deposit from their booking page. The balance is paid on the day, outside the app. A refund row means money is owed. Marking it paid does not send M-Pesa.${sandbox}`;
}
