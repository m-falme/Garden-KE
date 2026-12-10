import { nairobiTimestamp, stkPassword } from "@/lib/daraja/password";

export const DARAJA_TRANSACTION_TYPE = "CustomerPayBillOnline";
export const DARAJA_TRANSACTION_DESC = "Deposit";

export function stkPushBody(input: {
  shortcode: string;
  passkey: string;
  now: Date;
  amountKes: number;
  party: string;
  callbackUrl: string;
  accountReference: string;
}): Record<string, string | number> {
  const timestamp = nairobiTimestamp(input.now);
  return {
    BusinessShortCode: input.shortcode,
    Password: stkPassword(input.shortcode, input.passkey, timestamp),
    Timestamp: timestamp,
    TransactionType: DARAJA_TRANSACTION_TYPE,
    Amount: input.amountKes,
    PartyA: input.party,
    PartyB: input.shortcode,
    PhoneNumber: input.party,
    CallBackURL: input.callbackUrl,
    AccountReference: input.accountReference,
    TransactionDesc: DARAJA_TRANSACTION_DESC,
  };
}

export function stkQueryBody(input: {
  shortcode: string;
  passkey: string;
  now: Date;
  checkoutRequestId: string;
}): Record<string, string> {
  const timestamp = nairobiTimestamp(input.now);
  return {
    BusinessShortCode: input.shortcode,
    Password: stkPassword(input.shortcode, input.passkey, timestamp),
    Timestamp: timestamp,
    CheckoutRequestID: input.checkoutRequestId,
  };
}
