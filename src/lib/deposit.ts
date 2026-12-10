export const DEPOSIT_PERCENT = 30;

export function calculateDepositKes(totalKes: number): number {
  return Math.ceil((totalKes * DEPOSIT_PERCENT) / 10_000) * 100;
}

/** The remainder after the deposit. Paid on the day, outside the app. */
export function balanceDueOnTheDayKes(totalKes: number, depositKes: number): number {
  return Math.max(0, totalKes - depositKes);
}