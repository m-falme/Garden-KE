/**
 * Manual sandbox STK Push. Not part of CI.
 *
 * Uses the Daraja sandbox only. The default phone is Safaricom's published
 * sandbox test MSISDN (test-only, not a customer). Amount defaults to 1 KES
 * and is capped at 10. Prints the CheckoutRequestID and nothing secret.
 *
 *   npm run daraja:smoke
 *   npm run daraja:smoke -- 254708374149 1
 */
import { createDarajaClient } from "../src/lib/daraja/client";
import { toDarajaParty } from "../src/lib/daraja/phone";

const SANDBOX_TEST_MSISDN = "254708374149";

async function main(): Promise<void> {
  const environment = process.env.DARAJA_ENV?.trim() || "sandbox";
  if (environment !== "sandbox") {
    console.error("daraja:smoke only runs when DARAJA_ENV is sandbox.");
    process.exit(1);
  }

  const phone = toDarajaParty(process.argv[2] ?? SANDBOX_TEST_MSISDN);
  const amount = Number(process.argv[3] ?? "1");
  if (!phone) {
    console.error("Enter a Kenyan mobile number, like 254708374149.");
    process.exit(1);
  }
  if (!Number.isInteger(amount) || amount < 1 || amount > 10) {
    console.error("Amount must be a whole number from 1 to 10 KES.");
    process.exit(1);
  }

  const result = await createDarajaClient().stkPush({
    amountKes: amount,
    phone,
    accountReference: "SMOKE",
  });
  if (!result.ok) {
    console.error(result.error);
    process.exit(1);
  }

  console.log("STK Push accepted.");
  console.log(`CheckoutRequestID: ${result.checkoutRequestId}`);
  console.log(
    "Approve the prompt on the sandbox test phone. This script does not confirm the payment.",
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Daraja smoke test failed.");
  process.exit(1);
});
