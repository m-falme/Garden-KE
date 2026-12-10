import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEPOSIT_REFUND_LEAD_DAYS,
  MIN_BOOKING_LEAD_DAYS,
  QUOTE_HOLD_HOURS,
} from "@/lib/booking-policy";
import { calculateDepositKes } from "@/lib/deposit";
import { DATA_HOSTING } from "@/lib/legal";
import {
  legalDocumentText,
  privacyDocument,
  refundsDocument,
  termsDocument,
} from "@/lib/legal-content";

function headings(doc: { sections: readonly { id: string; heading: string }[] }) {
  return doc.sections.map((section) => ({
    id: section.id,
    heading: section.heading,
  }));
}

describe("legal page structure", () => {
  it("matches the terms outline", () => {
    expect(headings(termsDocument())).toMatchSnapshot();
  });

  it("matches the privacy outline", () => {
    expect(headings(privacyDocument())).toMatchSnapshot();
  });

  it("matches the refunds outline", () => {
    expect(headings(refundsDocument())).toMatchSnapshot();
  });
});

describe("legal pages follow the booking rules", () => {
  const terms = legalDocumentText(termsDocument());
  const privacy = legalDocumentText(privacyDocument());
  const refunds = legalDocumentText(refundsDocument());
  const combined = `${terms}\n${privacy}\n${refunds}`;

  it("states the quote hold, the deposit, and the lead time", () => {
    expect(calculateDepositKes(10_000)).toBe(3_000);
    expect(terms).toContain(`${QUOTE_HOLD_HOURS} hours`);
    expect(terms).toContain("30%");
    expect(terms).toContain("nearest KES 100");
    expect(terms).toContain("70%");
    expect(terms).toContain("Lipa Na M-Pesa Online");
    expect(terms).toContain("STK push");
    expect(terms).toContain("does not take money from your phone");
    expect(terms).toContain("M-Pesa PIN");
    expect(terms).toContain("not sent automatically");
    expect(terms).toContain(`${MIN_BOOKING_LEAD_DAYS} calendar day`);
    expect(terms).toContain("Africa/Nairobi");
    expect(terms).toContain("Sample listings");
    expect(terms).toContain("laws of Kenya");
  });

  it("states the refund cutoff without promising a payout date", () => {
    expect(refunds).toContain(
      `${DEPOSIT_REFUND_LEAD_DAYS} or more days before the event`,
    );
    expect(refunds).toContain("the deposit is kept");
    expect(refunds).toContain("processes it manually");
    expect(refunds).toContain("We will contact you");
    expect(refunds).not.toContain("within 7 days");
    expect(refunds).not.toContain("business days");
  });

  it("describes the data the product actually handles", () => {
    expect(privacy).toContain("Data Protection Act");
    expect(privacy).toContain(DATA_HOSTING.region);
    expect(privacy).toContain("Safaricom");
    expect(privacy).toContain("does not ask for your email");
    expect(privacy).toContain("third-party analytics");
    expect(privacy).toContain("httpOnly");
    expect(privacy).toContain("not httpOnly");
    expect(privacy).toContain("bustani:saved-venues");

    const accessSource = readFileSync(
      new URL("./booking-access.ts", import.meta.url),
      "utf8",
    );
    const cookieName = /BOOKING_ACCESS_COOKIE = "([^"]+)"/.exec(accessSource)?.[1];
    expect(cookieName).toBeTruthy();
    expect(privacy).toContain(cookieName ?? "");
    expect(combined).toContain("complaint@odpc.go.ke");
  });
});
